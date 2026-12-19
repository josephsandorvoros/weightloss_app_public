const PHASE_LABELS = ['', 'Foundation', 'Build', 'Intensify', 'Advance', 'Master']

const DEFAULT_PLANS = [
  {
    name: 'Phase 1: Foundation',
    phase: 1,
    description: 'Build movement habits, establish joint stability, learn proper form. Months 1–3.',
    days: [
      {
        dayName: 'Monday — Lower Body A',
        exercises: [
          { name: 'Seated leg press', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Goblet squat', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Seated leg curl', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated hip adduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Tuesday — Cardio + Core',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 30, category: 'cardio', wristSafe: true },
          { name: 'Dead bug', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Pallof press', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Side plank', targetSets: 3, targetReps: 20, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Wednesday — Upper Body (Wrist-Safe)',
        exercises: [
          { name: 'Chest press machine', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Seated cable row', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Lat pulldown', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'DB bicep curl', targetSets: 2, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Cable tricep pushdown', targetSets: 2, targetReps: 12, category: 'upper', wristSafe: true }
        ]
      },
      {
        dayName: 'Thursday — Active Recovery',
        exercises: [
          { name: 'Exercise bike', targetSets: 1, targetReps: 30, category: 'cardio', wristSafe: true },
          { name: 'Stretching / foam rolling', targetSets: 1, targetReps: 10, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Friday — Lower Body B',
        exercises: [
          { name: 'Bodyweight squat to chair', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: true },
          { name: 'DB Romanian deadlift', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Walking lunge', targetSets: 2, targetReps: 8, category: 'lower', wristSafe: true },
          { name: 'Glute bridge', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: true },
          { name: 'Cable kickback', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Saturday — Cardio',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 40, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Sunday — Rest',
        exercises: []
      }
    ]
  },
  {
    name: 'Phase 2: Build',
    phase: 2,
    description: 'Increase training volume, introduce progressive overload. Months 4–6.',
    days: [
      {
        dayName: 'Monday — Lower Body A (Quad Focus)',
        exercises: [
          { name: 'Leg press', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Goblet squat', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg extension', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Walking lunge', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Seated hip abduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Calf raise', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Tuesday — Upper Body + Core',
        exercises: [
          { name: 'Chest press machine', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Seated cable row', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Lat pulldown', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Machine shoulder press', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: false },
          { name: 'DB bicep curl', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Cable tricep pushdown', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Plank', targetSets: 3, targetReps: 30, category: 'core', wristSafe: true },
          { name: 'Pallof press', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Wednesday — Cardio + Glute Focus',
        exercises: [
          { name: 'Treadmill incline walk', targetSets: 1, targetReps: 40, category: 'cardio', wristSafe: true },
          { name: 'Barbell hip thrust', targetSets: 4, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Cable kickback', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 3, targetReps: 20, category: 'lower', wristSafe: false },
          { name: 'Side-lying leg abduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Thursday — Active Recovery',
        exercises: [
          { name: 'Exercise bike', targetSets: 1, targetReps: 35, category: 'cardio', wristSafe: true },
          { name: 'Stretching / foam rolling', targetSets: 1, targetReps: 15, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Friday — Lower Body B (Posterior Chain)',
        exercises: [
          { name: 'DB Romanian deadlift', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg press (narrow stance)', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Seated leg curl', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Glute bridge (single-leg)', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: true },
          { name: 'Seated hip adduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Step-ups', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true }
        ]
      },
      {
        dayName: 'Saturday — Cardio',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 50, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Sunday — Rest',
        exercises: []
      }
    ]
  },
  {
    name: 'Phase 3: Intensify',
    phase: 3,
    description: 'Increase intensity, supersets, more challenging movements. Months 7–12.',
    days: [
      {
        dayName: 'Monday — Legs A (Quad + Glute)',
        exercises: [
          { name: 'Leg press', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Goblet squat', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Walking lunge', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: true },
          { name: 'Leg extension', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Barbell hip thrust', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Tuesday — Push (Chest/Shoulders/Triceps)',
        exercises: [
          { name: 'Chest press machine', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Incline chest press machine', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Machine shoulder press', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: false },
          { name: 'Cable lateral raise', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: false },
          { name: 'Cable tricep pushdown', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Overhead tricep extension', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true }
        ]
      },
      {
        dayName: 'Wednesday — Cardio Intervals',
        exercises: [
          { name: 'Treadmill intervals', targetSets: 1, targetReps: 30, category: 'cardio', wristSafe: true },
          { name: 'Pallof press', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Dead bug', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Side plank', targetSets: 3, targetReps: 30, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Thursday — Pull (Back/Biceps)',
        exercises: [
          { name: 'Lat pulldown', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Seated cable row', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Single-arm DB row', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Face pulls', targetSets: 3, targetReps: 15, category: 'upper', wristSafe: false },
          { name: 'DB bicep curl', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Hammer curl', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true }
        ]
      },
      {
        dayName: 'Friday — Legs B (Posterior + Glute)',
        exercises: [
          { name: 'DB Romanian deadlift', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg press (wide stance)', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Seated leg curl', targetSets: 4, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Barbell hip thrust', targetSets: 4, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Cable kickback', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false },
          { name: 'Seated hip adduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Saturday — Cardio',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 60, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Sunday — Rest',
        exercises: []
      }
    ]
  },
  {
    name: 'Phase 4: Advance',
    phase: 4,
    description: 'Advanced strength, drop sets, tempo work, high volume. Months 13–18.',
    days: [
      {
        dayName: 'Monday — Legs A (Quad + Glute)',
        exercises: [
          { name: 'Leg press', targetSets: 4, targetReps: 8, category: 'lower', wristSafe: false },
          { name: 'Goblet squat', targetSets: 4, targetReps: 8, category: 'lower', wristSafe: true },
          { name: 'Bulgarian split squat', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg extension', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Barbell hip thrust', targetSets: 5, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Tuesday — Upper Body',
        exercises: [
          { name: 'Chest press machine', targetSets: 4, targetReps: 8, category: 'upper', wristSafe: true },
          { name: 'Lat pulldown', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Seated cable row', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Machine shoulder press', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: false },
          { name: 'Face pulls', targetSets: 3, targetReps: 15, category: 'upper', wristSafe: false },
          { name: 'DB bicep curl', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Cable tricep pushdown', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true }
        ]
      },
      {
        dayName: 'Wednesday — Glute + Cardio',
        exercises: [
          { name: 'Barbell hip thrust', targetSets: 5, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Cable kickback', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Side-lying cable abduction', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false },
          { name: 'Glute bridge (single-leg weighted)', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Treadmill incline walk', targetSets: 1, targetReps: 30, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Thursday — Legs B (Posterior Chain)',
        exercises: [
          { name: 'DB Romanian deadlift', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg press (wide stance)', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Seated leg curl', targetSets: 4, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Step-ups', targetSets: 3, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Seated hip adduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Calf raise', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Friday — Upper Body + Core',
        exercises: [
          { name: 'Chest press machine', targetSets: 4, targetReps: 8, category: 'upper', wristSafe: true },
          { name: 'Lat pulldown', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Single-arm DB row', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Cable lateral raise', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: false },
          { name: 'Pallof press', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Dead bug', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Side plank', targetSets: 3, targetReps: 30, category: 'core', wristSafe: true },
          { name: 'Plank', targetSets: 3, targetReps: 45, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Saturday — Cardio',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 60, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Sunday — Rest',
        exercises: []
      }
    ]
  },
  {
    name: 'Phase 5: Master',
    phase: 5,
    description: 'Peak performance, maintenance prep. Months 19–24.',
    days: [
      {
        dayName: 'Monday — Legs A (Heavy)',
        exercises: [
          { name: 'Leg press', targetSets: 5, targetReps: 8, category: 'lower', wristSafe: false },
          { name: 'Goblet squat', targetSets: 4, targetReps: 8, category: 'lower', wristSafe: true },
          { name: 'Bulgarian split squat', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Leg extension', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Barbell hip thrust', targetSets: 5, targetReps: 8, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false }
        ]
      },
      {
        dayName: 'Tuesday — Upper Body + HIIT',
        exercises: [
          { name: 'Chest press machine', targetSets: 4, targetReps: 8, category: 'upper', wristSafe: true },
          { name: 'Lat pulldown', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Seated cable row', targetSets: 4, targetReps: 10, category: 'upper', wristSafe: true },
          { name: 'Machine shoulder press', targetSets: 3, targetReps: 10, category: 'upper', wristSafe: false },
          { name: 'DB bicep curl', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Cable tricep pushdown', targetSets: 3, targetReps: 12, category: 'upper', wristSafe: true },
          { name: 'Bike HIIT', targetSets: 1, targetReps: 30, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Wednesday — Glute + Hamstring',
        exercises: [
          { name: 'Single-leg RDL', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Barbell hip thrust', targetSets: 5, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Cable kickback', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated leg curl', targetSets: 4, targetReps: 12, category: 'lower', wristSafe: false },
          { name: 'Side-lying cable abduction', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Seated hip abduction', targetSets: 4, targetReps: 20, category: 'lower', wristSafe: false },
          { name: 'Cable pull-through', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: true }
        ]
      },
      {
        dayName: 'Thursday — Active Recovery',
        exercises: [
          { name: 'Exercise bike', targetSets: 1, targetReps: 40, category: 'cardio', wristSafe: true },
          { name: 'Stretching / foam rolling', targetSets: 1, targetReps: 20, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Friday — Legs B + Upper Accessory',
        exercises: [
          { name: 'Leg press (wide stance)', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: false },
          { name: 'Step-ups', targetSets: 4, targetReps: 10, category: 'lower', wristSafe: true },
          { name: 'Walking lunge', targetSets: 3, targetReps: 12, category: 'lower', wristSafe: true },
          { name: 'Seated hip adduction', targetSets: 3, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Calf raise', targetSets: 4, targetReps: 15, category: 'lower', wristSafe: false },
          { name: 'Face pulls', targetSets: 3, targetReps: 15, category: 'upper', wristSafe: false },
          { name: 'Pallof press', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Dead bug', targetSets: 3, targetReps: 10, category: 'core', wristSafe: true },
          { name: 'Side plank', targetSets: 3, targetReps: 30, category: 'core', wristSafe: true },
          { name: 'Plank', targetSets: 3, targetReps: 60, category: 'core', wristSafe: true }
        ]
      },
      {
        dayName: 'Saturday — Cardio',
        exercises: [
          { name: 'Treadmill walk', targetSets: 1, targetReps: 60, category: 'cardio', wristSafe: true }
        ]
      },
      {
        dayName: 'Sunday — Rest',
        exercises: []
      }
    ]
  }
]
