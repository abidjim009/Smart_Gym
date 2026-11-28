export const EXERCISES = [
  {
    id: 1,
    slug: 'squat',
    name: 'Bodyweight Squat',
    muscles: ['Quads', 'Glutes', 'Core'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: ['knee', 'lower_back'],
    youtubeId: 'P-yaD24bUE8',
    hasLiveCoach: true,
    alternatives: [8, 4],
    steps: [
      'Stand with feet shoulder-width apart and toes slightly turned out.',
      'Push your hips back and bend your knees as if sitting into a chair.',
      'Keep your chest lifted and heels flat on the floor, then drive back up.'
    ],
    mistakes: [
      'Letting knees cave inward',
      'Lifting heels off the floor',
      'Rounding the lower back'
    ]
  },
  {
    id: 2,
    slug: 'pushup',
    name: 'Push-up (Standard or Knee)',
    muscles: ['Chest', 'Triceps', 'Shoulders'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: ['shoulder', 'wrist'],
    youtubeId: 'i9sTjhN4Z3M',
    hasLiveCoach: true,
    alternatives: [9, 10],
    steps: [
      'Place hands slightly wider than shoulders with arms straight.',
      'Lower your chest toward the floor while keeping elbows at a 45-degree angle.',
      'Keep your core tight and press back up to the starting plank position.'
    ],
    mistakes: [
      'Letting hips sag toward the floor',
      'Flaring elbows out to 90 degrees'
    ]
  },
  {
    id: 3,
    slug: 'plank',
    name: 'Forearm Plank',
    muscles: ['Core', 'Shoulders'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: ['shoulder', 'lower_back'],
    youtubeId: '3QZlgJ40LfU',
    hasLiveCoach: true,
    alternatives: [11, 4],
    steps: [
      'Rest on your forearms with elbows directly beneath your shoulders.',
      'Extend your legs behind you and brace your core and glutes.',
      'Hold a straight line from head to heels without holding your breath.'
    ],
    mistakes: [
      'Piking hips too high',
      'Dropping the lower back'
    ]
  },
  {
    id: 4,
    slug: 'glute_bridge',
    name: 'Glute Bridge',
    muscles: ['Glutes', 'Hamstrings'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: [],
    youtubeId: 'L9KZfxT654Y',
    hasLiveCoach: true,
    alternatives: [11, 8],
    steps: [
      'Lie on your back with knees bent and feet flat hip-width apart.',
      'Drive through your heels to lift your hips until knees, hips, and shoulders align.',
      'Pause for 1 second at the top and lower slowly.'
    ],
    mistakes: [
      'Overarching the lower back at the top',
      'Pushing through toes instead of heels'
    ]
  },
  {
    id: 5,
    slug: 'dumbbell_row',
    name: 'One-Arm Dumbbell Row',
    muscles: ['Upper Back', 'Lats', 'Biceps'],
    equipment: 'home_basics',
    difficulty: 'beginner',
    bodyPartsLoaded: ['lower_back', 'shoulder'],
    youtubeId: 'roCP6wCXPqo',
    hasLiveCoach: true,
    alternatives: [12, 11],
    steps: [
      'Support one hand and knee on a sturdy bench or chair with a flat back.',
      'Pull the dumbbell toward your hip while squeezing your shoulder blade.',
      'Lower the weight with control until your arm is fully extended.'
    ],
    mistakes: [
      'Twisting the torso to yank the weight up',
      'Shrugging the shoulder toward the ear'
    ]
  },
  {
    id: 6,
    slug: 'goblet_squat',
    name: 'Dumbbell Goblet Squat',
    muscles: ['Quads', 'Glutes', 'Core'],
    equipment: 'home_basics',
    difficulty: 'intermediate',
    bodyPartsLoaded: ['knee', 'lower_back'],
    youtubeId: '6mf0oa2GGUc',
    hasLiveCoach: false,
    alternatives: [1, 8],
    steps: [
      'Hold a dumbbell vertically against your chest with both hands under the top bell.',
      'Squat down between your knees while keeping your torso upright.',
      'Drive through mid-foot to return to standing.'
    ],
    mistakes: [
      'Letting the dumbbell pull your chest forward'
    ]
  },
  {
    id: 7,
    slug: 'barbell_bench',
    name: 'Barbell Bench Press',
    muscles: ['Chest', 'Shoulders', 'Triceps'],
    equipment: 'full_gym',
    difficulty: 'intermediate',
    bodyPartsLoaded: ['shoulder', 'wrist'],
    youtubeId: '4Y2ZdHCOXok',
    hasLiveCoach: false,
    alternatives: [10, 2],
    steps: [
      'Lie flat on the bench with eyes under the bar and feet planted firmly.',
      'Lower the bar with control to mid-chest with wrists stacked over elbows.',
      'Press the bar back up until elbows lock out smoothly.'
    ],
    mistakes: [
      'Bouncing the bar off the chest',
      'Bending wrists backward under load'
    ]
  },
  {
    id: 8,
    slug: 'wall_sit',
    name: 'Isometric Wall Sit',
    muscles: ['Quads', 'Glutes'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: ['knee'],
    youtubeId: 'sT0jUNnb9dk',
    hasLiveCoach: false,
    alternatives: [4, 11],
    steps: [
      'Press your upper and lower back flat against a smooth wall.',
      'Slide down until your knees are bent at a comfortable angle (45° to 90°).',
      'Hold steady while breathing evenly, then push back up.'
    ],
    mistakes: [
      'Resting hands on thighs to support weight'
    ]
  },
  {
    id: 9,
    slug: 'wall_pushup',
    name: 'Incline Wall Push-up',
    muscles: ['Chest', 'Shoulders', 'Triceps'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: [],
    youtubeId: 'YB0egDzsu18',
    hasLiveCoach: false,
    alternatives: [2, 10],
    steps: [
      'Stand arm-length away from a wall and place palms flat at chest height.',
      'Bend your elbows to bring your chest toward the wall in a straight body line.',
      'Push through your palms back to the starting position.'
    ],
    mistakes: [
      'Standing too close to the wall'
    ]
  },
  {
    id: 10,
    slug: 'dumbbell_floor_press',
    name: 'Dumbbell Floor Press',
    muscles: ['Chest', 'Triceps'],
    equipment: 'home_basics',
    difficulty: 'beginner',
    bodyPartsLoaded: ['shoulder'],
    youtubeId: 'uUGDRwge4F8',
    hasLiveCoach: false,
    alternatives: [9, 2],
    steps: [
      'Lie on your back on a mat with knees bent and hold a dumbbell in each hand.',
      'Press the dumbbells straight up over your chest.',
      'Lower slowly until the backs of your upper arms lightly touch the floor.'
    ],
    mistakes: [
      'Dropping elbows hard onto the floor'
    ]
  },
  {
    id: 11,
    slug: 'bird_dog',
    name: 'Bird-Dog Core Stability',
    muscles: ['Core', 'Glutes', 'Back'],
    equipment: 'none',
    difficulty: 'beginner',
    bodyPartsLoaded: [],
    youtubeId: 'xEDnlOxeJH4',
    hasLiveCoach: false,
    alternatives: [4, 3],
    steps: [
      'Start on hands and knees with a neutral spine.',
      'Extend opposite arm and leg while keeping hips level.',
      'Pause and return, then switch sides.'
    ],
    mistakes: [
      'Arching the lower back as the leg lifts'
    ]
  },
  {
    id: 12,
    slug: 'band_row',
    name: 'Resistance Band Row',
    muscles: ['Upper Back', 'Lats', 'Biceps'],
    equipment: 'home_basics',
    difficulty: 'beginner',
    bodyPartsLoaded: [],
    youtubeId: 'ysAjxPSFC7M',
    hasLiveCoach: true,
    alternatives: [5, 11],
    steps: [
      'Anchor a resistance band securely at chest height.',
      'Pull handles toward your ribs while keeping elbows near your body.',
      'Return slowly to the start.'
    ],
    mistakes: [
      'Leaning back to pull the band'
    ]
  }
];

export const EXERCISE_RULES = {
  squat: {
    id: 'squat',
    name: 'Bodyweight Squat',
    repType: 'rep',
    cameraPosition: 'Side or 45° angle, 2 meters away, full body visible',
    joints: [24, 26, 28],
    downAngle: 105,
    upAngle: 160,
    cues: {
      ready: 'Stand tall with feet shoulder-width apart',
      down: 'Good depth — drive back up through your heels',
      shallow: 'Bend knees a little deeper if comfortable'
    }
  },
  pushup: {
    id: 'pushup',
    name: 'Push-up',
    repType: 'rep',
    cameraPosition: 'Side angle at floor level, 2 meters away, full body visible',
    joints: [12, 14, 16],
    downAngle: 95,
    upAngle: 155,
    cues: {
      ready: 'Hold a straight plank line from shoulders to ankles',
      down: 'Solid chest depth — press smoothly back up',
      shallow: 'Lower chest slightly closer to the floor'
    }
  },
  plank: {
    id: 'plank',
    name: 'Forearm Plank',
    repType: 'hold',
    cameraPosition: 'Side angle at floor level, 2 meters away, head to heels visible',
    joints: [12, 24, 28],
    minAngle: 160,
    maxAngle: 195,
    cues: {
      ready: 'Brace core and keep hips level with shoulders',
      hold: 'Great alignment — keep breathing steadily',
      adjust: 'Level your hips so your back stays straight'
    }
  },
  glute_bridge: {
    id: 'glute_bridge',
    name: 'Glute Bridge',
    repType: 'rep',
    cameraPosition: 'Side angle on mat, 2 meters away, knees to shoulders visible',
    joints: [12, 24, 26],
    downAngle: 125,
    upAngle: 168,
    cues: {
      ready: 'Lie flat with knees bent and heels planted',
      down: 'Full hip extension — squeeze glutes and lower slowly',
      shallow: 'Lift hips slightly higher until aligned with knees'
    }
  },
  dumbbell_row: {
    id: 'dumbbell_row',
    name: 'One-Arm Dumbbell Row',
    repType: 'rep',
    cameraPosition: 'Side angle, 2 meters away, torso and pulling arm visible',
    joints: [12, 14, 16],
    downAngle: 95,
    upAngle: 155,
    cues: {
      ready: 'Keep spine flat and brace your core',
      down: 'Good elbow pull — lower the weight with control',
      shallow: 'Pull elbow slightly higher past your ribs'
    }
  },
  band_row: {
    id: 'band_row',
    name: 'Resistance Band Row',
    repType: 'rep',
    cameraPosition: 'Side or 45° angle, 2 meters away, torso and arms visible',
    joints: [12, 14, 16],
    downAngle: 95,
    upAngle: 155,
    cues: {
      ready: 'Stand tall with chest lifted and tension on the band',
      down: 'Great squeeze — return hands forward slowly',
      shallow: 'Draw elbows back beside your ribs'
    }
  }
};