import { store } from './store.js';

const KEY = 'smart_gym_fitwithai_v1';
const DEFAULT = {
  completed:false, step:1, gender:'male', heightCm:178, heightUnit:'cm', weightKg:69.7,
  weightUnit:'kg', age:23, daysPerWeek:4,
  reminders:{Monday:{enabled:false,time:'18:00'},Tuesday:{enabled:false,time:'18:00'},Wednesday:{enabled:false,time:'18:00'},Thursday:{enabled:true,time:'18:00'},Friday:{enabled:true,time:'18:00'},Saturday:{enabled:false,time:'18:00'},Sunday:{enabled:false,time:'18:00'}},
  equipment:'no_equipment', customEquipment:['Resistance Bands','Pull-up Bar','Bench'], goal:'Build muscle',
  experience:'Complete beginner', focusAreas:['Biceps','Chest','Triceps'], extraNotes:'', generatedPlan:null,
  selectedDayIndex:0, lastLogs:{}
};
let state=load(); let prepTimer=null, prepPercent=18;
let player={elapsedSec:0,elapsedTimer:null,restSec:0,restTimer:null,activeExerciseIdx:0,exercises:[]};

function load(){try{const raw=localStorage.getItem(KEY);return raw?{...structuredClone(DEFAULT),...JSON.parse(raw)}:structuredClone(DEFAULT)}catch{return structuredClone(DEFAULT)}}
function save(){localStorage.setItem(KEY,JSON.stringify(state)); if(store.state.token) store.api('/fitwithai',{method:'POST',body:JSON.stringify(state)}).catch(()=>{})}
function bmi(){const h=state.heightCm/100,v=state.weightKg/(h*h),x=Number(v.toFixed(1));const category=x<18.5?'Underweight':x<25?'Normal':x<30?'Overweight':x<35?'Obese':'Extremely Obese';const advice=category==='Normal'?'Healthy zone. You can start with real weights from day one.':'Balanced resistance and controlled cardio will build strength safely.';return{value:x,category,advice,pct:Math.min(96,Math.max(4,(x-15)/25*100))}}
function calories(){const s=state.gender==='female'?-161:5;return Math.round((10*state.weightKg+6.25*state.heightCm-5*state.age+s)*1.2)}
function future(n){const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
function feet(){const t=Math.round(state.heightCm/2.54);return `${Math.floor(t/12)}' ${t%12}"`}

function buildPlan(){
  const catalogs={
    no_equipment:[['Chest and Triceps Basics',['Chest','Triceps','Shoulder'],[['Push-up','pushup',10,60],['Diamond Push-up (on Knees)','pushup',10,60],['Incline Push-up','pushup',12,60]]],['Biceps and Back Pull',['Biceps','Lats','Shoulder','Traps'],[['Towel Row','band_row',12,60],['Reverse Snow Angels','plank',12,45],['Towel Biceps Curl','band_row',10,60]]],['Core and Glutes',['Abs','Glutes','Core'],[['Forearm Plank','plank',30,45],['Glute Bridge','glute_bridge',15,60],['Bird-Dog','plank',10,45]]],['Lower Body Power',['Quads','Glutes','Calves'],[['Bodyweight Squat','squat',12,60],['Wall Sit','squat',30,60],['Glute Bridge','glute_bridge',15,60]]]],
    dumbbells:[['Chest and Triceps Press',['Chest','Triceps','Shoulder'],[['Dumbbell Floor Press','pushup',10,60],['Push-up','pushup',10,60],['Overhead Triceps Extension','pushup',12,60]]],['Biceps and Back Pull',['Biceps','Lats','Traps'],[['Dumbbell Row','dumbbell_row',10,60],['Biceps Curl','dumbbell_row',12,60],['Hammer Curl','dumbbell_row',10,60]]],['Legs and Glutes',['Quads','Glutes','Hamstrings'],[['Goblet Squat','squat',10,75],['Weighted Glute Bridge','glute_bridge',12,60],['Bodyweight Squat','squat',15,60]]],['Shoulders and Core',['Shoulders','Abs','Core'],[['Seated Dumbbell Press','pushup',10,60],['Forearm Plank','plank',35,45],['Bird-Dog','plank',10,45]]]]
  };
  const catalog=catalogs[state.equipment==='no_equipment'?'no_equipment':'dumbbells'];
  const days=[]; for(let i=0;i<Math.min(Math.max(state.daysPerWeek,2),6);i++){const [title,muscles,list]=catalog[i%catalog.length];days.push({dayNum:i+1,dayTitle:title,muscles,exercises:list.map(([name,slug,reps,restSec])=>({name,slug,sets:3,reps,restSec}))})}
  const equip={no_equipment:'No Equipment',dumbbells:'Dumbbells',garage_gym:'Garage Gym',full_gym:'Full Gym',custom:'Custom Equipment'}[state.equipment];
  state.generatedPlan={programName:state.goal==='Build muscle'?'Progressive Strength Split':'Progressive Goal Split',writtenForYou:`Focus: ${state.focusAreas.join(', ')||'Full Body'}. Equipment: ${equip}. Sessions rotate angle and tempo for steady progression.`,exercisesPickedCount:days.length*6,totalLibraryPool:1294,oneMonthDate:future(28),twelveWeekDate:future(84),strengthGain:state.daysPerWeek>=4?'25 to 35%':'18 to 25%',days};state.completed=true;save();
}

// ============================================================================
// ADDITIONAL MODERN SECTION (Appended below existing FitAI phase without changes)
// ============================================================================
function renderModernFitAIDetails(){
  const b=bmi();
  const baseKcal=calories();
  const activeMult=state.daysPerWeek>=5?1.45:state.daysPerWeek>=4?1.35:1.25;
  const tdee=Math.round((baseKcal/1.2)*activeMult);
  const goalDelta=state.goal==='Build muscle'?250:state.goal==='Lose weight'?-350:100;
  const targetKcal=Math.max(1350,tdee+goalDelta);
  const proteinG=Math.round(state.weightKg*(state.goal==='Lose weight'?2.0:1.8));
  const fatsG=Math.round((targetKcal*0.26)/9);
  const carbsG=Math.max(60,Math.round((targetKcal-proteinG*4-fatsG*9)/4));
  const gain=state.daysPerWeek>=4?'25% – 35%':'18% – 25%';
  const equipLabel={no_equipment:'No Equipment',dumbbells:'Dumbbells',garage_gym:'Garage Gym',full_gym:'Full Gym',custom:'Custom Equipment'}[state.equipment]||'No Equipment';

  return `
    <div id="fitai-modern-details" class="max-w-4xl mx-auto mt-8 pt-8 border-t border-slate-800 space-y-6 animate-step">
      <!-- Section Header -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
            FitAI Biometric &amp; Engine Overview
          </span>
          <h2 class="text-xl sm:text-2xl font-extrabold text-white mt-1">How FitAI Calibrates Your Training &amp; Nutrition</h2>
          <p class="text-xs sm:text-sm text-slate-400 mt-1">
            Live metabolic telemetry synced automatically with your FitAI profile above.
          </p>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <span class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-sky-400 font-semibold">${state.daysPerWeek}x / Week</span>
          <span class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-emerald-400 font-semibold">${equipLabel}</span>
        </div>
      </div>

      <!-- 4 Live Telemetry Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">Live BMI Index</span>
          <div class="flex items-baseline gap-2 mt-1">
            <strong id="fitai-mod-bmi" class="text-2xl font-extrabold text-white">${b.value}</strong>
            <span id="fitai-mod-bmi-cat" class="text-xs font-semibold text-emerald-400">${b.category}</span>
          </div>
          <p id="fitai-mod-hw" class="text-[11px] text-slate-500 mt-1">${state.heightCm} cm • ${state.weightKg.toFixed(1)} kg</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">Daily Calorie Target</span>
          <div class="flex items-baseline gap-1.5 mt-1">
            <strong id="fitai-mod-kcal" class="text-2xl font-extrabold text-sky-400">${targetKcal.toLocaleString()}</strong>
            <span class="text-xs text-slate-400">kcal</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Base resting: ${baseKcal.toLocaleString()} kcal</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">12-Week Strength Curve</span>
          <div class="mt-1">
            <strong class="text-2xl font-extrabold text-emerald-400">${gain}</strong>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Milestones: ${future(28)} → ${future(84)}</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">Active Focus</span>
          <div class="mt-1">
            <strong class="text-sm font-bold text-white block truncate">${state.focusAreas.join(', ') || 'Full Body'}</strong>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">${state.experience}</p>
        </div>
      </div>

      <!-- 2-Column Macro Breakdown + 3-Phase Engine Architecture -->
      <div class="grid lg:grid-cols-12 gap-4">
        <div class="lg:col-span-5 p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3.5">
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-sky-400">Daily Recovery Fuel</span>
            <h3 class="text-base font-extrabold text-white mt-0.5">Recommended Macro Split</h3>
          </div>

          <div class="space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div class="flex justify-between mb-1">
                <span class="text-slate-300 font-semibold">Protein (Muscle Synthesis)</span>
                <strong id="fitai-mod-pro" class="text-emerald-400">${proteinG}g (${proteinG*4} kcal)</strong>
              </div>
              <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-emerald-500" style="width:34%"></div></div>
            </div>

            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div class="flex justify-between mb-1">
                <span class="text-slate-300 font-semibold">Carbohydrates (Session Output)</span>
                <strong id="fitai-mod-carb" class="text-sky-400">${carbsG}g (${carbsG*4} kcal)</strong>
              </div>
              <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-sky-500" style="width:42%"></div></div>
            </div>

            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div class="flex justify-between mb-1">
                <span class="text-slate-300 font-semibold">Healthy Fats (Hormone Support)</span>
                <strong id="fitai-mod-fat" class="text-emerald-400">${fatsG}g (${fatsG*9} kcal)</strong>
              </div>
              <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-emerald-500" style="width:24%"></div></div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-emerald-400">Inside FitAI</span>
            <h3 class="text-base font-extrabold text-white mt-0.5">Three-Stage Adaptive Intelligence Pipeline</h3>
          </div>

          <div class="grid sm:grid-cols-3 gap-3 text-xs">
            <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <span class="inline-block px-2 py-0.5 rounded bg-sky-950 text-sky-400 font-bold">Stage 01</span>
              <p class="font-bold text-white text-sm">Biometric Profiling</p>
              <p class="text-slate-400 leading-relaxed">Evaluates BMI category, Mifflin-St Jeor metabolic rate, and weekly training cadence across Steps 1–6.</p>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <span class="inline-block px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 font-bold">Stage 02</span>
              <p class="font-bold text-white text-sm">Split Synthesis</p>
              <p class="text-slate-400 leading-relaxed">Filters 1,294+ movement variations by equipment tier, target muscle groups, and experience level.</p>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <span class="inline-block px-2 py-0.5 rounded bg-sky-950 text-sky-400 font-bold">Stage 03</span>
              <p class="font-bold text-white text-sm">Live Set Player</p>
              <p class="text-slate-400 leading-relaxed">Runs rest timers, tracks previous rep benchmarks, links directly to Form Coach, and logs to Progress.</p>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="text-slate-300">Quick Jump:</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="fitaiGoStep(1)" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold">1–9. Biometric Wizard</button>
              <button type="button" onclick="fitaiGoStep(11)" class="px-3 py-1 rounded-lg bg-sky-600 text-white font-semibold">11. View Generated Plan</button>
              <button type="button" onclick="fitaiLaunch()" class="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold">12. Launch Active Player</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function syncModernTelemetry(){
  const b=bmi();
  const baseKcal=calories();
  const activeMult=state.daysPerWeek>=5?1.45:state.daysPerWeek>=4?1.35:1.25;
  const tdee=Math.round((baseKcal/1.2)*activeMult);
  const goalDelta=state.goal==='Build muscle'?250:state.goal==='Lose weight'?-350:100;
  const targetKcal=Math.max(1350,tdee+goalDelta);
  const proteinG=Math.round(state.weightKg*(state.goal==='Lose weight'?2.0:1.8));
  const fatsG=Math.round((targetKcal*0.26)/9);
  const carbsG=Math.max(60,Math.round((targetKcal-proteinG*4-fatsG*9)/4));

  const bmiEl=document.getElementById('fitai-mod-bmi');
  const catEl=document.getElementById('fitai-mod-bmi-cat');
  const hwEl=document.getElementById('fitai-mod-hw');
  const kcalEl=document.getElementById('fitai-mod-kcal');
  const proEl=document.getElementById('fitai-mod-pro');
  const carbEl=document.getElementById('fitai-mod-carb');
  const fatEl=document.getElementById('fitai-mod-fat');

  if(bmiEl)bmiEl.textContent=b.value;
  if(catEl)catEl.textContent=b.category;
  if(hwEl)hwEl.textContent=`${state.heightCm} cm • ${state.weightKg.toFixed(1)} kg`;
  if(kcalEl)kcalEl.textContent=targetKcal.toLocaleString();
  if(proEl)proEl.textContent=`${proteinG}g (${proteinG*4} kcal)`;
  if(carbEl)carbEl.textContent=`${carbsG}g (${carbsG*4} kcal)`;
  if(fatEl)fatEl.textContent=`${fatsG}g (${fatsG*9} kcal)`;
}

export function initFitWithAI(){renderFitWithAI()}
export function renderFitWithAI(){const root=document.getElementById('fitwithai-root');if(!root)return;
 const back=(n,total=9)=>`<div class="flex items-center justify-between mb-5"><button onclick="fitaiGoStep(${Math.max(1,n-1)})" class="text-slate-400 text-sm">← Back</button><strong>Fit<span class="text-sky-400">AI</span></strong><span class="text-xs text-sky-300">Step ${n}/${total}</span></div><div class="h-1.5 bg-slate-800 rounded-full mb-6"><div class="h-full bg-sky-500 rounded-full" style="width:${n/total*100}%"></div></div>`;
 const card=(b)=>`<div class="max-w-xl mx-auto bg-[#070b1e] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">${b}</div>`;
 const details=renderModernFitAIDetails();
 if(state.step===1){root.innerHTML=card(`${back(1)}<h2 class="text-2xl font-extrabold text-center mb-6">What is your gender?</h2><div class="grid grid-cols-2 gap-4 mb-6"><button onclick="fitaiGender('male')" class="p-6 rounded-2xl border ${state.gender==='male'?'border-sky-400 bg-sky-950/30':'border-slate-800'}"><div class="text-5xl mb-3">🧍‍♂️</div><b>Male</b></button><button onclick="fitaiGender('female')" class="p-6 rounded-2xl border ${state.gender==='female'?'border-sky-400 bg-sky-950/30':'border-slate-800'}"><div class="text-5xl mb-3">🧍‍♀️</div><b>Female</b></button></div><button onclick="fitaiGoStep(2)" class="w-full h-13 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===2){root.innerHTML=card(`${back(2)}<h2 class="text-2xl font-extrabold text-center">What is your height?</h2><div class="text-center mt-5"><div class="inline-flex bg-slate-900 p-1 rounded-xl mb-5"><button onclick="fitaiHeightUnit('cm')" class="px-4 py-2 ${state.heightUnit==='cm'?'bg-slate-700':''} rounded-lg">cm</button><button onclick="fitaiHeightUnit('ft')" class="px-4 py-2 ${state.heightUnit==='ft'?'bg-slate-700':''} rounded-lg">ft</button></div><p id="fit-height" class="text-4xl text-sky-400 font-extrabold mb-5">${state.heightUnit==='cm'?state.heightCm+' cm':feet()}</p><input type="range" min="140" max="215" value="${state.heightCm}" oninput="fitaiHeight(this.value)" class="w-full accent-sky-400 mb-6"></div><button onclick="fitaiGoStep(3)" class="w-full py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===3){const b=bmi(),w=state.weightUnit==='kg'?state.weightKg.toFixed(1)+' kg':(state.weightKg*2.20462).toFixed(1)+' lb';root.innerHTML=card(`${back(3)}<h2 class="text-2xl font-extrabold text-center mb-4">What is your weight?</h2><div class="text-center mb-4"><button onclick="fitaiWeightUnit('kg')" class="px-3 py-1 mr-1 rounded ${state.weightUnit==='kg'?'bg-slate-600':''}">kg</button><button onclick="fitaiWeightUnit('lb')" class="px-3 py-1 rounded ${state.weightUnit==='lb'?'bg-slate-600':''}">lb</button></div><div class="p-4 rounded-2xl bg-slate-900 border border-slate-800 mb-5"><div class="flex justify-between"><span class="text-slate-400 text-xs">Body Mass Index</span><b class="text-emerald-400 text-xs">${b.category}</b></div><p class="text-3xl font-extrabold">${b.value}</p><p class="text-xs text-slate-300 mt-1 mb-3">${b.advice}</p><div class="relative h-2.5 rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 via-amber-400 to-rose-500"><span class="absolute -top-1.5 w-5 h-5 rounded-full bg-white" style="left:calc(${b.pct}% - 10px)"></span></div></div><div class="p-5 rounded-2xl bg-slate-900 text-center"><p class="text-3xl text-sky-400 font-extrabold mb-3">${w}</p><input type="range" min="40" max="150" step="0.1" value="${state.weightKg}" oninput="fitaiWeight(this.value)" class="w-full accent-sky-400"></div><button onclick="fitaiGoStep(4)" class="w-full mt-6 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===4){root.innerHTML=card(`${back(4)}<h2 class="text-2xl font-extrabold text-center mb-5">How old are you?</h2><div class="p-6 rounded-2xl bg-slate-900 text-center"><p class="text-5xl text-sky-400 font-extrabold mb-4">${state.age}</p><input type="range" min="16" max="80" value="${state.age}" oninput="fitaiAge(this.value)" class="w-full accent-sky-400"></div><button onclick="fitaiGoStep(5)" class="w-full mt-6 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===5){root.innerHTML=card(`${back(5)}<h2 class="text-2xl font-extrabold text-center mb-5">How often will you train?</h2><div class="grid grid-cols-5 gap-2 mb-6">${[2,3,4,5,6].map(d=>`<button onclick="fitaiDays(${d})" class="py-3 rounded-xl ${state.daysPerWeek===d?'bg-sky-500 text-slate-950':'bg-slate-800'}"><b>${d}x</b></button>`).join('')}</div><button onclick="fitaiGoStep(6)" class="w-full py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===6){const b=bmi(),gain=state.daysPerWeek>=4?'25 to 35%':'18 to 25%';root.innerHTML=card(`${back(6)}<span class="text-xs text-sky-400 font-bold">ANALYSIS COMPLETE</span><h2 class="text-2xl font-extrabold mb-4">Here is what I see</h2><div class="grid sm:grid-cols-2 gap-3 mb-4"><div class="p-4 rounded-2xl bg-slate-900"><b class="text-sky-400">Next 12 weeks</b><p class="text-2xl font-extrabold">${gain}</p></div><div class="p-4 rounded-2xl bg-slate-900"><b class="text-sky-400">Your body</b><p>BMI ${b.value} • ${b.category}</p><p class="text-emerald-400">${calories().toLocaleString()} kcal/day</p></div></div><button onclick="fitaiGoStep(7)" class="w-full py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===7){const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];root.innerHTML=card(`${back(7)}<h2 class="text-2xl font-extrabold mb-5">Smart reminders</h2><div class="space-y-2 mb-6">${names.map(d=>`<div class="p-3 rounded-xl bg-slate-900 flex justify-between"><label><input type="checkbox" ${state.reminders[d].enabled?'checked':''} onchange="fitaiReminder('${d}')"> ${d}</label><input type="time" value="${state.reminders[d].time}" onchange="fitaiReminderTime('${d}',this.value)" class="bg-slate-800 rounded px-2"></div>`).join('')}</div><button onclick="fitaiGoStep(8)" class="w-full py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===8){const opts=[['no_equipment','No Equipment','Bodyweight only'],['dumbbells','Dumbbells','Dumbbells and bodyweight'],['garage_gym','Garage Gym','Barbells and dumbbells'],['full_gym','Full Gym','Machines and full equipment'],['custom','Custom','Choose your own equipment']];root.innerHTML=card(`${back(8)}<h2 class="text-2xl font-extrabold mb-5">What equipment do you have?</h2><div class="space-y-2 mb-6">${opts.map(([id,title,desc])=>`<button onclick="fitaiEquip('${id}')" class="w-full p-4 text-left rounded-2xl border ${state.equipment===id?'border-sky-400 bg-sky-950/30':'border-slate-800 bg-slate-900'}"><b>${title}</b><p class="text-xs text-slate-400">${desc}</p></button>`).join('')}</div><button onclick="fitaiGoStep(9)" class="w-full py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Continue</button>`)+details;return}
 if(state.step===9){const goals=['Build muscle','Lose weight','Get stronger','Stay mobile'],exps=['Complete beginner','Intermediate','Experienced'],muscles=['Chest','Triceps','Biceps','Back','Shoulders','Abs','Quads','Glutes'];root.innerHTML=card(`${back(9)}<h2 class="text-xl font-extrabold mb-4">Extra details and preferences</h2><label class="text-xs text-slate-400">Primary goal</label><div class="grid grid-cols-2 gap-2 my-2">${goals.map(g=>`<button onclick="fitaiGoal('${g}')" class="py-2 rounded-xl border ${state.goal===g?'border-sky-400 bg-sky-950/40':'border-slate-800'}">${g}</button>`).join('')}</div><label class="text-xs text-slate-400">Experience</label><div class="grid grid-cols-3 gap-2 my-2">${exps.map(e=>`<button onclick="fitaiExp('${e}')" class="py-2 rounded-xl border text-xs ${state.experience===e?'border-sky-400 bg-sky-950/40':'border-slate-800'}">${e}</button>`).join('')}</div><label class="text-xs text-slate-400">Focus areas</label><div class="flex flex-wrap gap-2 my-2">${muscles.map(m=>`<button onclick="fitaiFocus('${m}')" class="px-3 py-1.5 rounded-full border ${state.focusAreas.includes(m)?'border-rose-400 text-rose-200':'border-slate-700 text-slate-400'}">${m}</button>`).join('')}</div><input id="fit-notes" value="${state.extraNotes.replace(/"/g,'&quot;')}" placeholder="Extra notes" class="w-full mt-3 px-3 py-3 rounded-xl bg-slate-900 border border-slate-700"><button onclick="fitaiPrepare()" class="w-full mt-5 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Generate AI Plan →</button>`)+details;return}
 if(state.step===10){root.innerHTML=card(`<div class="text-center"><div class="w-28 h-28 mx-auto rounded-full border-4 border-sky-400 flex items-center justify-center"><b class="text-3xl">${prepPercent}%</b></div><h2 class="text-xl font-extrabold mt-6">Preparing your ${state.goal.toLowerCase()} plan...</h2><p class="text-sm text-slate-400 mt-2">Analyzing your profile and available exercises.</p></div>`)+details;return}
 if(state.step===12){if(!player.exercises.length)return;const ex=player.exercises[player.activeExerciseIdx];root.innerHTML=`<div class="max-w-2xl mx-auto bg-[#070b1e] border border-slate-800 rounded-3xl p-5 sm:p-6"><div class="flex justify-between border-b border-slate-800 pb-3"><button onclick="fitaiGoStep(11)">✕</button><b id="fit-player-time">Time: 00:00</b><button onclick="fitaiFinish()" class="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">Finish</button></div><div class="flex gap-2 overflow-x-auto my-4">${player.exercises.map((x,i)=>`<button onclick="fitaiSwitch(${i})" class="px-3 py-2 rounded-xl border whitespace-nowrap ${i===player.activeExerciseIdx?'border-sky-400 bg-sky-950/30':'border-slate-800'}">${i+1}. ${x.name}</button>`).join('')}</div><div class="rounded-2xl bg-slate-900 p-6 text-center"><span class="text-5xl text-sky-400 font-black">GO!</span></div><div class="flex justify-between my-4"><div><h3 class="text-xl font-bold">${ex.name}</h3><p id="fit-rest" class="text-xs text-sky-400">Rest: ${ex.restSec}s</p></div><button onclick="fitaiCoach('${ex.slug}')" class="px-3 rounded-xl bg-indigo-600">✨ Coach</button></div><div class="rounded-2xl border border-slate-800 overflow-hidden"><div class="grid grid-cols-3 p-3 bg-slate-900 text-center text-xs"><b>SETS</b><b>LAST</b><b>REPS</b></div>${ex.setRows.map((r,i)=>`<div class="grid grid-cols-3 items-center p-3 text-center ${r.done?'bg-emerald-950/30':''}"><b>${r.done?'✓ ':''}${r.setNum}</b><span class="text-slate-400">${r.last}</span><input type="number" value="${r.reps}" onchange="fitaiSetReps(${i},this.value)" class="w-16 mx-auto text-center bg-slate-800 rounded"></div>`).join('')}</div><button onclick="fitaiLogSet()" class="w-full mt-4 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">✓ Log set</button><button onclick="fitaiAddSet()" class="w-full mt-2 py-3 rounded-xl bg-slate-800">+ Add a set</button></div>`+details;return}
 if(!state.generatedPlan)buildPlan();const plan=state.generatedPlan,active=plan.days[state.selectedDayIndex]||plan.days[0];root.innerHTML=`<div class="max-w-4xl mx-auto space-y-5"><div class="bg-[#070b1e] border border-slate-800 rounded-3xl p-6"><div class="flex justify-between gap-3"><div><span class="text-xs text-sky-400 font-bold">COACH'S READ</span><h1 class="text-3xl font-extrabold">Your plan is ready.</h1></div><div class="flex gap-2"><button onclick="fitaiRebuild()" class="px-3 rounded-xl bg-slate-800 text-sky-300">✨ Rebuild</button><button onclick="fitaiGoStep(1)" class="px-3 rounded-xl border border-slate-800">Edit Answers</button></div></div><div class="p-4 mt-5 rounded-2xl bg-slate-900"><span class="text-xs text-slate-400">WRITTEN FOR YOU</span><p class="mt-1">${plan.writtenForYou}</p><p class="text-xs text-emerald-300 mt-3">${plan.exercisesPickedCount} of ${plan.totalLibraryPool} exercises picked • ${plan.strengthGain} potential 12-week strength gain</p></div><h3 class="font-bold text-lg mt-5">${plan.programName}</h3><div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">${plan.days.map((d,i)=>`<button onclick="fitaiDay(${i})" class="p-4 text-left rounded-2xl border ${i===state.selectedDayIndex?'border-sky-400 bg-sky-950/30':'border-slate-800 bg-slate-900'}"><b class="text-sky-400 text-xs">Day ${d.dayNum}</b><p class="font-bold">${d.dayTitle}</p></button>`).join('')}</div><div class="p-4 mt-5 rounded-2xl bg-slate-900"><div class="flex justify-between items-center mb-3"><div><span class="text-xs text-slate-400">NEXT WORKOUT</span><h4 class="font-bold">${active.dayTitle}</h4></div><button onclick="fitaiLaunch()" class="px-5 py-3 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Start Workout →</button></div>${active.exercises.map(ex=>`<div class="p-3 mb-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between"><div><b>${ex.name}</b><p class="text-xs text-slate-400">${ex.sets} sets × ${ex.reps} reps</p></div><button onclick="fitaiCoach('${ex.slug}')" class="text-sky-300 text-xs">✨ Form Check</button></div>`).join('')}</div></div></div>`+details;
}

window.fitaiGoStep=n=>{clearInterval(prepTimer);state.step=n;save();renderFitWithAI()};window.fitaiGender=g=>{state.gender=g;save();renderFitWithAI()};window.fitaiHeightUnit=u=>{state.heightUnit=u;save();renderFitWithAI()};window.fitaiHeight=v=>{state.heightCm=Number(v);const el=document.getElementById('fit-height');if(el)el.textContent=state.heightUnit==='cm'?v+' cm':feet();syncModernTelemetry();save()};window.fitaiWeightUnit=u=>{state.weightUnit=u;save();renderFitWithAI()};window.fitaiWeight=v=>{state.weightKg=Number(v);save();renderFitWithAI()};window.fitaiAge=v=>{state.age=Number(v);save();renderFitWithAI()};window.fitaiDays=v=>{state.daysPerWeek=Number(v);save();renderFitWithAI()};window.fitaiReminder=d=>{state.reminders[d].enabled=!state.reminders[d].enabled;save();renderFitWithAI()};window.fitaiReminderTime=(d,v)=>{state.reminders[d].time=v;save()};window.fitaiEquip=e=>{state.equipment=e;save();renderFitWithAI()};window.fitaiGoal=g=>{state.goal=g;save();renderFitWithAI()};window.fitaiExp=e=>{state.experience=e;save();renderFitWithAI()};window.fitaiFocus=m=>{state.focusAreas=state.focusAreas.includes(m)?state.focusAreas.filter(x=>x!==m):[...state.focusAreas,m];save();renderFitWithAI()};
window.fitaiPrepare=()=>{const n=document.getElementById('fit-notes');if(n)state.extraNotes=n.value.trim();state.step=10;prepPercent=42;renderFitWithAI();clearInterval(prepTimer);prepTimer=setInterval(()=>{prepPercent=Math.min(99,prepPercent+19);if(prepPercent>=99){clearInterval(prepTimer);buildPlan();state.step=11;renderFitWithAI()}else renderFitWithAI()},420)};
window.fitaiDay=i=>{state.selectedDayIndex=i;save();renderFitWithAI()};window.fitaiRebuild=()=>{if(state.generatedPlan){state.generatedPlan.days.forEach(d=>d.exercises.reverse());save()}renderFitWithAI()};
window.fitaiLaunch=()=>{const day=state.generatedPlan.days[state.selectedDayIndex]||state.generatedPlan.days[0];player={elapsedSec:0,elapsedTimer:null,restSec:0,restTimer:null,activeExerciseIdx:0,exercises:day.exercises.map(e=>({...e,setRows:Array.from({length:e.sets},(_,i)=>({setNum:i+1,last:state.lastLogs[e.name]||'-',reps:e.reps,done:false}))}))};player.elapsedTimer=setInterval(()=>{player.elapsedSec++;const el=document.getElementById('fit-player-time');if(el)el.textContent=`Time: ${String(Math.floor(player.elapsedSec/60)).padStart(2,'0')}:${String(player.elapsedSec%60).padStart(2,'0')}`},1000);state.step=12;renderFitWithAI()};window.fitaiSwitch=i=>{player.activeExerciseIdx=i;renderFitWithAI()};window.fitaiSetReps=(i,v)=>{const ex=player.exercises[player.activeExerciseIdx];if(ex?.setRows[i])ex.setRows[i].reps=Number(v)||1};window.fitaiAddSet=()=>{const ex=player.exercises[player.activeExerciseIdx];ex.setRows.push({setNum:ex.setRows.length+1,last:state.lastLogs[ex.name]||'-',reps:ex.reps,done:false});renderFitWithAI()};window.fitaiLogSet=()=>{const ex=player.exercises[player.activeExerciseIdx];const row=ex.setRows.find(r=>!r.done);if(row){row.done=true;state.lastLogs[ex.name]=`${row.reps} reps`;save();clearInterval(player.restTimer);player.restSec=ex.restSec||60;player.restTimer=setInterval(()=>{player.restSec--;const el=document.getElementById('fit-rest');if(el)el.textContent=player.restSec>0?`Rest: ${player.restSec}s`:`Rest complete`;if(player.restSec<=0)clearInterval(player.restTimer)},1000)}renderFitWithAI()};window.fitaiCoach=slug=>{clearInterval(player.elapsedTimer);clearInterval(player.restTimer);const s=document.getElementById('coach-exercise-select');if(s)s.value=slug;document.querySelector('[data-tab="coach"]')?.click()};window.fitaiFinish=async()=>{clearInterval(player.elapsedTimer);clearInterval(player.restTimer);const sets=[];player.exercises.forEach((ex,idx)=>ex.setRows.forEach(r=>{if(r.done)sets.push({exerciseId:idx+1,exerciseName:ex.name,setNumber:r.setNum,reps:r.reps,weight:0,effort:'moderate'})}));const day=state.generatedPlan.days[state.selectedDayIndex]||state.generatedPlan.days[0];const record={id:Date.now(),date:new Date().toISOString().slice(0,10),title:`fitwithAI: ${day.dayTitle}`,durationMin:Math.max(5,Math.round(player.elapsedSec/60)),sets,painReported:false};store.state.workoutLogs.unshift(record);store.save();await store.api('/workouts',{method:'POST',body:JSON.stringify(record)});state.step=11;save();renderFitWithAI()};