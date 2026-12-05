export function generateLocalFallbackReply(message, context, image) {
  const q = (message || '').toLowerCase();
  context = context || {};
  const profile = context.profile || {};
  const joints = [...new Set(context.limitations || [])];
  const targets = context.nutritionTargets || {};
  const equipment = profile.equipment || 'your available equipment';
  const goal = profile.goal || 'your fitness goal';
  const minutes = Number(profile.minutes_per_session || profile.minutesPerSession || 0);
  const risk = context.fatigueForecast?.riskLevel;
  const asksAboutWorkout = /\b(workout|work out|training|session|exercise plan)\b/i.test(q);
  const asksAboutWeightLoss = /\b(weight loss|lose weight|fat loss|lose fat|reduce weight)\b/i.test(q);

  if (/\b(chest pain|faint(?:ing|ness)?|severe injury|can't breathe|cannot breathe)\b/i.test(q)) {
    return 'I’m sorry you’re dealing with that. Please stop exercising and seek urgent medical help for chest pain, fainting, trouble breathing, or a severe injury. I can help with general training questions once you’re safe.';
  }

  if (image) {
    return [
      `I received your food photo (${image.fileName}). I can’t reliably identify foods or portions from images while offline, so I won’t guess the nutrition.`,
      '',
      'If you type the foods and approximate amounts, I can estimate them, for example: “150 g chicken breast and 200 g cooked rice.”',
      '',
      'Photo estimates can still vary by ingredients, cooking method, and portion size.'
    ].join('\n');
  }

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/i.test(q.trim())) {
    return `Hi${profile.goal ? `! I can help you work toward ${profile.goal}` : '! I’m your Smart Gym fitness assistant'}. Ask me about a workout, exercise alternatives, recovery, or nutrition.`;
  }
  if (/\b(thanks|thank you|thx)\b/i.test(q.trim())) {
    return 'You’re welcome! What would you like help with next—your workout, recovery, or nutrition?';
  }
  const asksAboutFood = /\b(meal|food|protein|nutrition|calorie|diet|macro)\b/i.test(q);
  if (asksAboutFood && asksAboutWeightLoss) {
    return [
      'For gradual weight loss, choose filling meals with a protein source, plenty of vegetables, and a portion of high-fiber carbohydrates.',
      '',
      '- **Breakfast:** eggs with vegetables and whole-grain toast, or plain yogurt with oats and fruit.',
      '- **Lunch:** grilled chicken, fish, tofu, or dal with vegetables and a moderate portion of rice or roti.',
      '- **Snack:** fruit, plain yogurt, or a small handful of nuts.',
      '- **Dinner:** fish, chicken, tofu, or beans with vegetables; add rice or roti to suit your hunger and activity.',
      '',
      'Keep portions and cooking oil in mind, and aim for a steady, sustainable calorie deficit rather than skipping meals. Tell me your food preferences and I can suggest a simple day of meals.'
    ].join('\n');
  }
  if ((!asksAboutWorkout && /\b(knee|joint|pain|injur)\b/i.test(q)) || (/\b(swap|alternative|replace)\b/i.test(q) && !asksAboutFood && !asksAboutWorkout)) {
    const limitationText = joints.length ? ` I’ll keep your flagged areas (${joints.join(', ')}) in mind.` : '';
    return `Sure—tell me which exercise you want to replace and what equipment you have, and I’ll suggest a closer match for ${goal}.${limitationText} If an exercise causes pain, stop rather than pushing through it.`;
  }
  if (asksAboutWorkout) {
    const duration = minutes || (/\b15\s*(?:min|minutes)\b/i.test(q) ? 15 : 30);
    const limitationText = joints.length ? ` I’ll avoid loading your flagged areas (${joints.join(', ')}); tell me which movements feel comfortable.` : '';
    return `Let’s plan a ${duration}-minute session for ${goal} using ${equipment}. A balanced session usually includes a short warm-up, a few relevant strength movements, and an easy cool-down.${limitationText} Tell me what equipment you want to use and I can make the routine more specific.`;
  }
  if (/\b(deload|fatigue|forecast|sore|recovery|rest day)\b/i.test(q)) {
    const riskText = risk ? ` Your current app forecast is ${risk}; use it as a guide, not a diagnosis.` : '';
    return `For general recovery, consider an easier session or a rest day if soreness is affecting your movement or performance. Keep activity comfortable, sleep well, and build training back gradually.${riskText} If you have sharp, worsening, or persistent pain, stop and consult a qualified professional.`;
  }
  if (/\b(meal|protein|diet|macro|nutrition|calorie)\b/i.test(q)) {
    const targetParts = [];
    if (targets.calories) targetParts.push(`${targets.calories} kcal`);
    if (targets.proteinG) targetParts.push(`${targets.proteinG} g protein`);
    const targetsText = targetParts.length ? ` Your saved daily targets are ${targetParts.join(' and ')}.` : '';
    return `I can help you compare meals with your goals. A useful next step is to share what you ate and approximate portions; nutrition numbers are estimates and depend on ingredients and preparation.${targetsText}`;
  }
  if (/\b(form|posture|technique|symmetry)\b/i.test(q)) {
    const report = context.coachReport || {};
    const reps = report.reps ? ` Your current form report shows ${report.reps} reps${report.lastScore ? ` and a score of ${report.lastScore}` : ''}.` : '';
    return `I can offer general technique cues, but I can’t assess your movement from text alone.${reps} Tell me the exercise and what feels difficult, and I’ll suggest a few cues to try. Stop if you feel pain.`;
  }

  return `I’m your Smart Gym fitness assistant${profile.goal ? `, here to support ${profile.goal}` : ''}. I can help with workouts, exercise alternatives, recovery, nutrition estimates, or form cues. What are you working on today?`;
}
