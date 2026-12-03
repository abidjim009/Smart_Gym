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
function bmi(){const h=state.heightCm/100,v=state.weightKg/(h*h),x=Number(v.toFixed(1));const category=x<18.5?'Underweight':x<25?'Normal':x<30?'Overweight':x<35?'Obese':'Extremely Obese';const advice='BMI is a rough estimate, not a measure of fitness or training readiness.';return{value:x,category,advice,pct:Math.min(96,Math.max(4,(x-15)/25*100))}}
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
  const movementPool=new Set(catalog.flatMap((group)=>group[2].map(([name])=>name)));
  const exerciseCount=days.reduce((count,day)=>count+day.exercises.length,0);
  state.generatedPlan={programName:state.goal==='Build muscle'?'Progressive Strength Split':'Progressive Goal Split',writtenForYou:`Focus areas: ${state.focusAreas.join(', ')||'Full Body'}. Equipment: ${equip}. Weekly sessions are built from the available movement templates.`,exercisesPickedCount:exerciseCount,totalLibraryPool:movementPool.size,oneMonthDate:future(28),twelveWeekDate:future(84),days};state.completed=true;save();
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
  const equipLabel={no_equipment:'No Equipment',dumbbells:'Dumbbells',garage_gym:'Garage Gym',full_gym:'Full Gym',custom:'Custom Equipment'}[state.equipment]||'No Equipment';

  return `
    <div id="fitai-modern-details" class="max-w-4xl mx-auto mt-8 pt-8 border-t border-slate-800 space-y-6 animate-step">
      <!-- Section Header -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
            YOUR PLAN, AT A GLANCE
          </span>
          <h2 class="text-xl sm:text-2xl font-extrabold text-white mt-1">Your training profile, at a glance</h2>
          <p class="text-xs sm:text-sm text-slate-400 mt-1">
            A quick look at your choices and general estimates. These are for guidance, not a medical assessment.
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
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">BMI estimate</span>
          <div class="flex items-baseline gap-2 mt-1">
            <strong id="fitai-mod-bmi" class="text-2xl font-extrabold text-white">${b.value}</strong>
            <span id="fitai-mod-bmi-cat" class="text-xs font-semibold text-emerald-400">${b.category}</span>
          </div>
          <p id="fitai-mod-hw" class="text-[11px] text-slate-500 mt-1">${state.heightCm} cm • ${state.weightKg.toFixed(1)} kg</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">Estimated daily energy</span>
          <div class="flex items-baseline gap-1.5 mt-1">
            <strong id="fitai-mod-kcal" class="text-2xl font-extrabold text-sky-400">${targetKcal.toLocaleString()}</strong>
            <span class="text-xs text-slate-400">kcal</span>
          </div>
          <p id="fitai-mod-base-kcal" class="text-[11px] text-slate-500 mt-1">Baseline energy estimate: ${baseKcal.toLocaleString()} kcal</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span class="text-[11px] uppercase tracking-wider text-slate-400 block">Weekly Training Schedule</span>
          <div class="mt-1">
          <strong class="text-2xl font-extrabold text-emerald-400">${state.daysPerWeek} days / week</strong>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">A schedule setting, not a strength-gain prediction.</p>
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
            <h3 class="text-base font-extrabold text-white mt-0.5">Illustrative macro split</h3>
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
            <h3 class="text-base font-extrabold text-white mt-0.5">How your plan comes together</h3>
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
              <p class="text-slate-400 leading-relaxed">Builds your weekly split from the available equipment-specific movement templates.</p>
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
  const baseKcalEl=document.getElementById('fitai-mod-base-kcal');
  const proEl=document.getElementById('fitai-mod-pro');
  const carbEl=document.getElementById('fitai-mod-carb');
  const fatEl=document.getElementById('fitai-mod-fat');

  if(bmiEl)bmiEl.textContent=b.value;
  if(catEl)catEl.textContent=b.category;
  if(hwEl)hwEl.textContent=`${state.heightCm} cm • ${state.weightKg.toFixed(1)} kg`;
  if(kcalEl)kcalEl.textContent=targetKcal.toLocaleString();
  if(baseKcalEl)baseKcalEl.textContent=`Baseline energy estimate: ${baseKcal.toLocaleString()} kcal`;
  if(proEl)proEl.textContent=`${proteinG}g (${proteinG*4} kcal)`;
  if(carbEl)carbEl.textContent=`${carbsG}g (${carbsG*4} kcal)`;
  if(fatEl)fatEl.textContent=`${fatsG}g (${fatsG*9} kcal)`;
}

function renderFitHero(){
  const equipment={no_equipment:'No equipment',dumbbells:'Dumbbells',garage_gym:'Garage gym',full_gym:'Full gym',custom:'Custom equipment'}[state.equipment]||'Equipment not set';
  const progress=state.step>=11?100:state.step===10?96:Math.min(100,(state.step/9)*100);
  const action=state.step===11
    ? '<button type="button" class="fitai-hero-action" onclick="fitaiGoStep(1)">Adjust your plan <span aria-hidden="true">→</span></button>'
    : state.step===12
      ? '<button type="button" class="fitai-hero-action" onclick="fitaiGoStep(11)">Back to your plan <span aria-hidden="true">→</span></button>'
      : state.step===10
        ? '<span class="fitai-hero-status" role="status">Building your plan…</span>'
        : '<button type="button" class="fitai-hero-action" onclick="document.getElementById(\'fitai-wizard\')?.scrollIntoView({behavior:\'smooth\',block:\'center\'})">Continue setup <span aria-hidden="true">↓</span></button>';

  return `
    <section class="fitai-hero fitai-enter" aria-labelledby="fitai-hero-title">
      <div class="fitai-hero-copy">
        <span class="fitai-eyebrow"><span class="fitai-live-dot" aria-hidden="true"></span> FITWITHAI · YOUR TRAINING SPACE</span>
        <h1 id="fitai-hero-title">A stronger routine, built around you.</h1>
        <p>Choose your schedule, equipment, and focus. Build a flexible split, then track each set at your own pace.</p>
        <div class="fitai-hero-stats" aria-label="Current training settings">
          <span><strong>${Number(state.daysPerWeek) || 0}</strong> days / week</span>
          <span><strong>${equipment}</strong></span>
        </div>
        ${action}
        <div class="fitai-progress-track" role="progressbar" aria-label="Plan setup progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}">
          <span style="width:${progress}%"></span>
        </div>
      </div>
      <div class="fitai-photo-stage" aria-label="Athletes training">
        <img class="fitai-photo fitai-photo-man" src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&amp;fit=crop&amp;w=1000&amp;q=82" alt="Man strength training at a gym" fetchpriority="high">
        <img class="fitai-photo fitai-photo-woman" src="https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&amp;fit=crop&amp;w=700&amp;q=82" alt="Woman athlete working through a training session" loading="lazy">
        <span class="fitai-photo-label"><span class="fitai-live-dot" aria-hidden="true"></span> TRAIN YOUR WAY</span>
      </div>
    </section>
  `;
}

export function initFitWithAI(){renderFitWithAI()}
export function renderFitWithAI(){const root=document.getElementById('fitwithai-root');if(!root)return;
 const back=(n,total=9)=>{const progress=Math.round(n/total*100);return `<div class="fitai-step-meta"><button type="button" onclick="fitaiGoStep(${Math.max(1,n-1)})" class="fitai-back-button"><span aria-hidden="true">←</span> Back</button><strong class="fitai-step-brand">Fit<span>AI</span></strong><span class="fitai-step-count">STEP ${String(n).padStart(2,'0')} <small>OF ${String(total).padStart(2,'0')}</small></span></div><div class="fitai-step-progress" role="progressbar" aria-label="Setup progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%"></span></div>`};
 const card=(b,width='max-w-xl')=>`${renderFitHero()}<div id="fitai-wizard" class="fitai-panel ${width} mx-auto p-6 sm:p-8">${b}</div>`;
 const intro=(eyebrow,title,copy)=>`<div class="fitai-step-intro"><span class="fitai-step-kicker">${eyebrow}</span><h2>${title}</h2><p>${copy}</p></div>`;
 const next=(step,label='Continue')=>`<button type="button" onclick="fitaiGoStep(${step})" class="fitai-continue">${label}<span aria-hidden="true">→</span></button>`;
 const details=renderModernFitAIDetails();
 if(state.step===1){
  const genderOption=(gender,label,image)=>`
   <button type="button" class="fitai-choice-card" aria-pressed="${state.gender===gender}" onclick="fitaiGender('${gender}')">
    <span class="fitai-choice-image-wrap">
     <img class="fitai-choice-image" src="${image}" alt="" loading="lazy" decoding="async">
     <span class="fitai-choice-selected" aria-hidden="true">✓</span>
    </span>
    <span class="fitai-choice-copy"><span><strong>${label}</strong><small>${label} profile</small></span><span class="fitai-choice-arrow" aria-hidden="true">→</span></span>
   </button>`;
  root.innerHTML=card(`${back(1)}
   <div class="fitai-step-intro">
    <span class="fitai-step-kicker">STEP 01 · YOUR PROFILE</span>
    <h2>Let's make your plan personal</h2>
    <p>Choose the profile that best fits you. We'll use it for your baseline energy estimate, and you can change it later.</p>
   </div>
   <div class="fitai-choice-grid" role="group" aria-label="Choose a profile">
    ${genderOption('male','Male','https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&amp;fit=crop&amp;w=700&amp;q=82')}
    ${genderOption('female','Female','https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&amp;fit=crop&amp;w=700&amp;q=82')}
   </div>
   <p class="fitai-choice-note"><span aria-hidden="true">ⓘ</span> This only helps personalize your starting estimate.</p>
   <button type="button" onclick="fitaiGoStep(2)" class="fitai-continue">Continue <span aria-hidden="true">→</span></button>`)+details;
  return;
 }
 if(state.step===2){
  const heightValue=state.heightUnit==='cm'?`${state.heightCm} cm`:feet();
  root.innerHTML=card(`${back(2)}
   ${intro('STEP 02 · BODY MEASUREMENTS','How tall are you?','A simple starting measurement helps us personalize your estimates.')}
   <div class="fitai-measure-card">
    <div class="fitai-unit-toggle" role="group" aria-label="Height unit">
     <button type="button" aria-pressed="${state.heightUnit==='cm'}" onclick="fitaiHeightUnit('cm')">cm</button>
     <button type="button" aria-pressed="${state.heightUnit==='ft'}" onclick="fitaiHeightUnit('ft')">ft / in</button>
    </div>
    <div class="fitai-metric-readout"><span>YOUR HEIGHT</span><strong id="fit-height">${heightValue}</strong><small>Slide to adjust</small></div>
    <label class="fitai-range-label" for="fit-height-range">Height</label>
    <input id="fit-height-range" type="range" min="140" max="215" step="1" value="${state.heightCm}" aria-label="Height in centimeters" aria-valuetext="${heightValue}" oninput="fitaiHeight(this.value)" class="fitai-range">
    <div class="fitai-range-ends"><span>140 cm</span><span>215 cm</span></div>
   </div>
   <p class="fitai-support-note"><span aria-hidden="true">ⓘ</span> You can switch units or fine-tune this later.</p>
   ${next(3)}`)+details;
  return;
 }
 if(state.step===3){
  const b=bmi();
  const weightValue=state.weightUnit==='kg'?`${state.weightKg.toFixed(1)} kg`:`${(state.weightKg*2.20462).toFixed(1)} lb`;
  const lowLabel=state.weightUnit==='kg'?'40 kg':`${Math.round(40*2.20462)} lb`;
  const highLabel=state.weightUnit==='kg'?'150 kg':`${Math.round(150*2.20462)} lb`;
  root.innerHTML=card(`${back(3)}
   ${intro('STEP 03 · BODY MEASUREMENTS','What is your weight?','Use the slider for a starting estimate. Your weight stays editable in your profile.')}
   <div class="fitai-unit-toggle fitai-unit-toggle-centered" role="group" aria-label="Weight unit">
    <button type="button" aria-pressed="${state.weightUnit==='kg'}" onclick="fitaiWeightUnit('kg')">kg</button>
    <button type="button" aria-pressed="${state.weightUnit==='lb'}" onclick="fitaiWeightUnit('lb')">lb</button>
   </div>
   <div class="fitai-measure-card">
    <div class="fitai-metric-readout"><span>YOUR WEIGHT</span><strong id="fit-weight">${weightValue}</strong><small>Slide to adjust</small></div>
    <label class="fitai-range-label" for="fit-weight-range">Weight</label>
    <input id="fit-weight-range" type="range" min="40" max="150" step="0.1" value="${state.weightKg}" aria-label="Weight in kilograms" aria-valuetext="${weightValue}" oninput="fitaiWeight(this.value)" class="fitai-range">
    <div class="fitai-range-ends"><span>${lowLabel}</span><span>${highLabel}</span></div>
   </div>
   <div class="fitai-insight-card">
    <div class="fitai-insight-heading"><span>BMI ESTIMATE</span><strong id="fit-weight-bmi-category">${b.category}</strong></div>
    <div class="fitai-insight-value"><strong id="fit-weight-bmi">${b.value}</strong><span>rough estimate</span></div>
    <p id="fit-weight-bmi-advice">${b.advice}</p>
    <div class="fitai-bmi-scale" aria-hidden="true"><span id="fit-weight-bmi-marker" style="left:${b.pct}%"></span></div>
    <div class="fitai-range-ends"><span>Lower</span><span>Higher</span></div>
   </div>
   ${next(4)}`)+details;
  return;
 }
 if(state.step===4){
  root.innerHTML=card(`${back(4)}
   ${intro('STEP 04 · ABOUT YOU','How old are you?','Age helps us shape a more useful baseline estimate.')}
   <div class="fitai-measure-card fitai-age-card">
    <div class="fitai-metric-readout"><span>YOUR AGE</span><strong><span id="fit-age">${state.age}</span><small>years old</small></strong><small>Choose any age from 16 to 80</small></div>
    <label class="fitai-range-label" for="fit-age-range">Age</label>
    <input id="fit-age-range" type="range" min="16" max="80" step="1" value="${state.age}" aria-label="Age in years" oninput="fitaiAge(this.value)" class="fitai-range">
    <div class="fitai-range-ends"><span>16 years</span><span>80 years</span></div>
   </div>
   <p class="fitai-support-note"><span aria-hidden="true">ⓘ</span> This is used for estimates, not to judge your fitness.</p>
   ${next(5)}`)+details;
  return;
 }
 if(state.step===5){
  const dayOptions=[[2,'A gentle start'],[3,'A balanced rhythm'],[4,'A focused routine'],[5,'A bigger commitment'],[6,'A high-frequency week']];
  root.innerHTML=card(`${back(5)}
   ${intro('STEP 05 · YOUR ROUTINE','How many days feel realistic?','Choose a schedule you can comfortably return to week after week.')}
   <div class="fitai-training-grid" role="group" aria-label="Training days per week">
    ${dayOptions.map(([days,description])=>`<button type="button" class="fitai-training-choice" aria-pressed="${state.daysPerWeek===days}" onclick="fitaiDays(${days})"><strong>${days}</strong><span>days / week</span><small>${description}</small></button>`).join('')}
   </div>
   <p class="fitai-support-note"><span aria-hidden="true">✦</span> Your plan will use the number of sessions you choose here.</p>
   ${next(6)}`)+details;
  return;
 }
 if(state.step===6){
  const b=bmi();
  root.innerHTML=card(`${back(6)}
   ${intro('STEP 06 · YOUR STARTING POINT','Here is your starting snapshot','These are helpful estimates, not grades or diagnoses. You can adjust your answers at any time.')}
   <div class="fitai-snapshot-grid" aria-label="Profile summary">
    <article class="fitai-snapshot-card"><span class="fitai-snapshot-icon" aria-hidden="true">◉</span><small>BODY MASS INDEX</small><strong>${b.value}</strong><span>${b.category}</span><p>A rough screening measure, not a diagnosis.</p></article>
    <article class="fitai-snapshot-card"><span class="fitai-snapshot-icon" aria-hidden="true">↗</span><small>BASELINE ENERGY</small><strong>${calories().toLocaleString()}</strong><span>kcal / day</span><p>An estimate based on your profile.</p></article>
    <article class="fitai-snapshot-card"><span class="fitai-snapshot-icon" aria-hidden="true">↻</span><small>WEEKLY RHYTHM</small><strong>${state.daysPerWeek}</strong><span>sessions / week</span><p>A schedule you selected for yourself.</p></article>
   </div>
   ${next(7)}`,'max-w-2xl')+details;
  return;
 }
 if(state.step===7){
  const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const selectedCount=names.filter(day=>state.reminders[day].enabled).length;
  root.innerHTML=card(`${back(7)}
   ${intro('STEP 07 · GENTLE REMINDERS','When would a nudge help?','Pick the days and times that fit your week. You can leave every day off if you prefer.')}
   <div class="fitai-reminder-summary"><span class="fitai-reminder-summary-icon" aria-hidden="true">☼</span><span><strong>${selectedCount} ${selectedCount===1?'day':'days'} selected</strong><small>Choose any days that work for you</small></span></div>
   <div class="fitai-reminder-grid">
    ${names.map(day=>`<div class="fitai-reminder-card"><button type="button" class="fitai-reminder-toggle" aria-pressed="${state.reminders[day].enabled}" aria-label="${day} reminder ${state.reminders[day].enabled?'on':'off'}" onclick="fitaiReminder('${day}')"><span class="fitai-day-short">${day.slice(0,3)}</span><span class="fitai-reminder-day-name">${day}</span><span class="fitai-reminder-check" aria-hidden="true">✓</span></button>${state.reminders[day].enabled?`<label class="fitai-time-field">Reminder time<input type="time" value="${state.reminders[day].time}" aria-label="${day} reminder time" onchange="fitaiReminderTime('${day}',this.value)"></label>`:''}</div>`).join('')}
   </div>
   ${next(8)}`,'max-w-2xl')+details;
  return;
 }
 if(state.step===8){
  const opts=[['no_equipment','No equipment','Bodyweight sessions','◎'],['dumbbells','Dumbbells','A pair of weights','◒'],['garage_gym','Garage gym','A few home essentials','⌂'],['full_gym','Full gym','Machines and free weights','▦'],['custom','Custom setup','A different mix of equipment','✦']];
  root.innerHTML=card(`${back(8)}
   ${intro('STEP 08 · YOUR SPACE','What equipment do you have?','Choose the option that comes closest. Your plan draws from the movement templates currently available.')}
   <div class="fitai-equipment-grid" role="group" aria-label="Available equipment">
    ${opts.map(([id,title,description,icon])=>`<button type="button" class="fitai-equipment-choice" aria-pressed="${state.equipment===id}" onclick="fitaiEquip('${id}')"><span class="fitai-equipment-icon" aria-hidden="true">${icon}</span><span class="fitai-equipment-copy"><strong>${title}</strong><small>${description}</small></span><span class="fitai-equipment-check" aria-hidden="true">✓</span></button>`).join('')}
   </div>
   ${next(9)}`,'max-w-2xl')+details;
  return;
 }
 if(state.step===9){
  const goals=[['Build muscle','Add strength and size','✦'],['Lose weight','Take a steady, sustainable approach','↘'],['Get stronger','Build strength over time','↗'],['Stay mobile','Move well and stay active','↔']];
  const experiences=[['Complete beginner','New or returning to training'],['Intermediate','Some consistent experience'],['Experienced','Comfortable with a routine']];
  const muscles=['Chest','Triceps','Biceps','Back','Shoulders','Abs','Quads','Glutes'];
  const equipmentLabel={no_equipment:'No equipment',dumbbells:'Dumbbells',garage_gym:'Garage gym',full_gym:'Full gym',custom:'Custom setup'}[state.equipment]||'Equipment not set';
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  root.innerHTML=card(`${back(9)}
   ${intro('STEP 09 · YOUR PREFERENCES','What would you like to work toward?','A little context helps shape a plan that feels more like yours.')}
   <section class="fitai-preference-section" aria-labelledby="fitai-goal-label">
    <div class="fitai-preference-heading"><span class="fitai-preference-number">01</span><div><h3 id="fitai-goal-label">Your main focus</h3><p>Choose the goal that matters most right now.</p></div></div>
    <div class="fitai-goal-grid" role="group" aria-label="Primary training goal">
     ${goals.map(([goal,description,icon])=>`<button type="button" class="fitai-goal-choice" aria-pressed="${state.goal===goal}" onclick="fitaiGoal('${goal}')"><span class="fitai-goal-icon" aria-hidden="true">${icon}</span><strong>${goal}</strong><small>${description}</small></button>`).join('')}
    </div>
   </section>
   <section class="fitai-preference-section" aria-labelledby="fitai-experience-label">
    <div class="fitai-preference-heading"><span class="fitai-preference-number">02</span><div><h3 id="fitai-experience-label">Your training experience</h3><p>We will use this to set a sensible starting point.</p></div></div>
    <div class="fitai-experience-grid" role="group" aria-label="Training experience">
     ${experiences.map(([experience,description])=>`<button type="button" class="fitai-experience-choice" aria-pressed="${state.experience===experience}" onclick="fitaiExp('${experience}')"><strong>${experience}</strong><small>${description}</small></button>`).join('')}
    </div>
   </section>
   <section class="fitai-preference-section" aria-labelledby="fitai-focus-label">
    <div class="fitai-preference-heading"><span class="fitai-preference-number">03</span><div><h3 id="fitai-focus-label">Areas you enjoy focusing on</h3><p>Select any that interest you. Leave blank for a balanced mix.</p></div></div>
    <div class="fitai-focus-grid" role="group" aria-label="Training focus areas">
     ${muscles.map(muscle=>`<button type="button" class="fitai-focus-chip" aria-pressed="${state.focusAreas.includes(muscle)}" onclick="fitaiFocus('${muscle}')">${muscle}<span aria-hidden="true">${state.focusAreas.includes(muscle)?'✓':'+'}</span></button>`).join('')}
    </div>
   </section>
   <div class="fitai-notes-field"><label for="fit-notes">Anything else we should keep in mind? <span>Optional</span></label><textarea id="fit-notes" rows="3" placeholder="For example: exercises you enjoy, or anything you'd like to avoid.">${escapeHtml(state.extraNotes)}</textarea></div>
   <div class="fitai-plan-recap"><span class="fitai-plan-recap-icon" aria-hidden="true">✦</span><span><strong>Your starting plan</strong><small>${state.daysPerWeek} days / week · ${equipmentLabel} · ${state.goal}</small></span></div>
   <button type="button" onclick="fitaiPrepare()" class="fitai-continue">Build my plan <span aria-hidden="true">→</span></button>`,'max-w-3xl')+details;
  return;
 }
 if(state.step===10){root.innerHTML=card(`<div class="text-center"><div class="w-28 h-28 mx-auto rounded-full border-4 border-sky-400 flex items-center justify-center"><b class="text-3xl">${prepPercent}%</b></div><h2 class="text-xl font-extrabold mt-6">Preparing your ${state.goal.toLowerCase()} plan...</h2><p class="text-sm text-slate-400 mt-2">Analyzing your profile and available exercises.</p></div>`)+details;return}
 if(state.step===12){if(!player.exercises.length)return;const ex=player.exercises[player.activeExerciseIdx];root.innerHTML=`${renderFitHero()}<div class="fitai-panel fitai-player-panel max-w-2xl mx-auto p-5 sm:p-6"><div class="flex justify-between border-b border-slate-800 pb-3"><button onclick="fitaiGoStep(11)" aria-label="Return to plan">✕</button><b id="fit-player-time">Time: 00:00</b><button onclick="fitaiFinish()" class="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">Finish</button></div><div class="flex gap-2 overflow-x-auto my-4">${player.exercises.map((x,i)=>`<button onclick="fitaiSwitch(${i})" class="px-3 py-2 rounded-xl border whitespace-nowrap ${i===player.activeExerciseIdx?'border-sky-400 bg-sky-950/30':'border-slate-800'}">${i+1}. ${x.name}</button>`).join('')}</div><div class="rounded-2xl bg-slate-900 p-6 text-center"><span class="text-5xl text-sky-400 font-black">GO!</span></div><div class="flex justify-between my-4"><div><h3 class="text-xl font-bold">${ex.name}</h3><p id="fit-rest" class="text-xs text-sky-400">Rest: ${ex.restSec}s</p></div><button onclick="fitaiCoach('${ex.slug}')" class="px-3 rounded-xl bg-indigo-600">✨ Coach</button></div><div class="rounded-2xl border border-slate-800 overflow-hidden"><div class="grid grid-cols-3 p-3 bg-slate-900 text-center text-xs"><b>SETS</b><b>LAST</b><b>REPS</b></div>${ex.setRows.map((r,i)=>`<div class="grid grid-cols-3 items-center p-3 text-center ${r.done?'bg-emerald-950/30':''}"><b>${r.done?'✓ ':''}${r.setNum}</b><span class="text-slate-400">${r.last}</span><input type="number" value="${r.reps}" onchange="fitaiSetReps(${i},this.value)" class="w-16 mx-auto text-center bg-slate-800 rounded"></div>`).join('')}</div><button onclick="fitaiLogSet()" class="w-full mt-4 py-4 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">✓ Log set</button><button onclick="fitaiAddSet()" class="w-full mt-2 py-3 rounded-xl bg-slate-800">+ Add a set</button></div>`+details;return}
 if(!state.generatedPlan)buildPlan();const plan=state.generatedPlan,active=plan.days[state.selectedDayIndex]||plan.days[0];const plannedExerciseCount=plan.days.reduce((count,day)=>count+day.exercises.length,0);root.innerHTML=`${renderFitHero()}<div class="fitai-panel fitai-result-panel max-w-4xl mx-auto space-y-5 p-6"><div class="flex justify-between gap-3"><div><span class="text-xs text-sky-400 font-bold">COACH'S READ</span><h1 class="text-3xl font-extrabold">Your plan is ready.</h1></div><div class="flex gap-2"><button onclick="fitaiRebuild()" class="px-3 rounded-xl bg-slate-800 text-sky-300">✨ Rebuild</button><button onclick="fitaiGoStep(1)" class="px-3 rounded-xl border border-slate-800">Edit Answers</button></div></div><div class="p-4 mt-5 rounded-2xl bg-slate-900"><span class="text-xs text-slate-400">WRITTEN FOR YOU</span><p class="mt-1">${plan.writtenForYou}</p><p class="text-xs text-emerald-300 mt-3">${plannedExerciseCount} planned exercise slots across ${plan.days.length} training days</p></div><h3 class="font-bold text-lg mt-5">${plan.programName}</h3><div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">${plan.days.map((d,i)=>`<button onclick="fitaiDay(${i})" class="p-4 text-left rounded-2xl border ${i===state.selectedDayIndex?'border-sky-400 bg-sky-950/30':'border-slate-800 bg-slate-900'}"><b class="text-sky-400 text-xs">Day ${d.dayNum}</b><p class="font-bold">${d.dayTitle}</p></button>`).join('')}</div><div class="p-4 mt-5 rounded-2xl bg-slate-900"><div class="flex justify-between items-center mb-3"><div><span class="text-xs text-slate-400">NEXT WORKOUT</span><h4 class="font-bold">${active.dayTitle}</h4></div><button onclick="fitaiLaunch()" class="px-5 py-3 rounded-2xl bg-sky-500 text-slate-950 font-extrabold">Start Workout →</button></div>${active.exercises.map(ex=>`<div class="p-3 mb-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between"><div><b>${ex.name}</b><p class="text-xs text-slate-400">${ex.sets} sets × ${ex.reps} reps</p></div><button onclick="fitaiCoach('${ex.slug}')" class="text-sky-300 text-xs">✨ Form Check</button></div>`).join('')}</div></div>`+details;
}

window.fitaiGoStep=n=>{clearInterval(prepTimer);state.step=n;save();renderFitWithAI()};
window.fitaiGender=g=>{state.gender=g;save();renderFitWithAI()};
window.fitaiHeightUnit=u=>{state.heightUnit=u;save();renderFitWithAI()};
window.fitaiHeight=v=>{
  state.heightCm=Number(v);
  const display=state.heightUnit==='cm'?`${state.heightCm} cm`:feet();
  const el=document.getElementById('fit-height');
  const range=document.getElementById('fit-height-range');
  if(el)el.textContent=display;
  if(range)range.setAttribute('aria-valuetext',display);
  syncModernTelemetry();
  save();
};
window.fitaiWeightUnit=u=>{state.weightUnit=u;save();renderFitWithAI()};
window.fitaiWeight=v=>{
  state.weightKg=Number(v);
  const display=state.weightUnit==='kg'?`${state.weightKg.toFixed(1)} kg`:`${(state.weightKg*2.20462).toFixed(1)} lb`;
  const b=bmi();
  const weightEl=document.getElementById('fit-weight');
  const range=document.getElementById('fit-weight-range');
  const bmiEl=document.getElementById('fit-weight-bmi');
  const categoryEl=document.getElementById('fit-weight-bmi-category');
  const adviceEl=document.getElementById('fit-weight-bmi-advice');
  const marker=document.getElementById('fit-weight-bmi-marker');
  if(weightEl)weightEl.textContent=display;
  if(range)range.setAttribute('aria-valuetext',display);
  if(bmiEl)bmiEl.textContent=b.value;
  if(categoryEl)categoryEl.textContent=b.category;
  if(adviceEl)adviceEl.textContent=b.advice;
  if(marker)marker.style.left=`${b.pct}%`;
  syncModernTelemetry();
  save();
};
window.fitaiAge=v=>{
  state.age=Number(v);
  const ageEl=document.getElementById('fit-age');
  const range=document.getElementById('fit-age-range');
  if(ageEl)ageEl.textContent=String(state.age);
  if(range)range.setAttribute('aria-valuetext',`${state.age} years`);
  syncModernTelemetry();
  save();
};
window.fitaiDays=v=>{state.daysPerWeek=Number(v);save();renderFitWithAI()};
window.fitaiReminder=d=>{state.reminders[d].enabled=!state.reminders[d].enabled;save();renderFitWithAI()};
window.fitaiReminderTime=(d,v)=>{state.reminders[d].time=v;save()};
window.fitaiEquip=e=>{state.equipment=e;save();renderFitWithAI()};
window.fitaiGoal=g=>{state.goal=g;save();renderFitWithAI()};
window.fitaiExp=e=>{state.experience=e;save();renderFitWithAI()};
window.fitaiFocus=m=>{state.focusAreas=state.focusAreas.includes(m)?state.focusAreas.filter(x=>x!==m):[...state.focusAreas,m];save();renderFitWithAI()};
window.fitaiPrepare=()=>{const n=document.getElementById('fit-notes');if(n)state.extraNotes=n.value.trim();state.step=10;prepPercent=42;renderFitWithAI();clearInterval(prepTimer);prepTimer=setInterval(()=>{prepPercent=Math.min(99,prepPercent+19);if(prepPercent>=99){clearInterval(prepTimer);buildPlan();state.step=11;renderFitWithAI()}else renderFitWithAI()},420)};
window.fitaiDay=i=>{state.selectedDayIndex=i;save();renderFitWithAI()};window.fitaiRebuild=()=>{if(state.generatedPlan){state.generatedPlan.days.forEach(d=>d.exercises.reverse());save()}renderFitWithAI()};
window.fitaiLaunch=()=>{const day=state.generatedPlan.days[state.selectedDayIndex]||state.generatedPlan.days[0];player={elapsedSec:0,elapsedTimer:null,restSec:0,restTimer:null,activeExerciseIdx:0,exercises:day.exercises.map(e=>({...e,setRows:Array.from({length:e.sets},(_,i)=>({setNum:i+1,last:state.lastLogs[e.name]||'-',reps:e.reps,done:false}))}))};player.elapsedTimer=setInterval(()=>{player.elapsedSec++;const el=document.getElementById('fit-player-time');if(el)el.textContent=`Time: ${String(Math.floor(player.elapsedSec/60)).padStart(2,'0')}:${String(player.elapsedSec%60).padStart(2,'0')}`},1000);state.step=12;renderFitWithAI()};window.fitaiSwitch=i=>{player.activeExerciseIdx=i;renderFitWithAI()};window.fitaiSetReps=(i,v)=>{const ex=player.exercises[player.activeExerciseIdx];if(ex?.setRows[i])ex.setRows[i].reps=Number(v)||1};window.fitaiAddSet=()=>{const ex=player.exercises[player.activeExerciseIdx];ex.setRows.push({setNum:ex.setRows.length+1,last:state.lastLogs[ex.name]||'-',reps:ex.reps,done:false});renderFitWithAI()};window.fitaiLogSet=()=>{const ex=player.exercises[player.activeExerciseIdx];const row=ex.setRows.find(r=>!r.done);if(row){row.done=true;state.lastLogs[ex.name]=`${row.reps} reps`;save();clearInterval(player.restTimer);player.restSec=ex.restSec||60;player.restTimer=setInterval(()=>{player.restSec--;const el=document.getElementById('fit-rest');if(el)el.textContent=player.restSec>0?`Rest: ${player.restSec}s`:`Rest complete`;if(player.restSec<=0)clearInterval(player.restTimer)},1000)}renderFitWithAI()};window.fitaiCoach=slug=>{clearInterval(player.elapsedTimer);clearInterval(player.restTimer);const s=document.getElementById('coach-exercise-select');if(s)s.value=slug;document.querySelector('[data-tab="coach"]')?.click()};window.fitaiFinish=async()=>{clearInterval(player.elapsedTimer);clearInterval(player.restTimer);const sets=[];player.exercises.forEach((ex,idx)=>ex.setRows.forEach(r=>{if(r.done)sets.push({exerciseId:idx+1,exerciseName:ex.name,setNumber:r.setNum,reps:r.reps,weight:0,effort:'moderate'})}));const day=state.generatedPlan.days[state.selectedDayIndex]||state.generatedPlan.days[0];const record={id:Date.now(),date:new Date().toISOString().slice(0,10),title:`fitwithAI: ${day.dayTitle}`,durationMin:Math.max(5,Math.round(player.elapsedSec/60)),sets,painReported:false};store.state.workoutLogs.unshift(record);store.save();await store.api('/workouts',{method:'POST',body:JSON.stringify(record)});state.step=11;save();renderFitWithAI()};