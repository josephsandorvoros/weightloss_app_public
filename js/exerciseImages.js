function exerciseImageUrl (path) {
  return `${path}?v=7`
}

const EXERCISE_IMAGES = {
  "barbell bench press": {
    "label": "Barbell bench press",
    "photos": [
      "assets/exercises/everkinetic-0042-tension.svg",
      "assets/exercises/everkinetic-0042-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "incline barbell bench press": {
    "label": "Incline barbell bench press",
    "photos": [
      "assets/exercises/everkinetic-0043-tension.svg",
      "assets/exercises/everkinetic-0043-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "decline bench press": {
    "label": "Decline bench press",
    "photos": [
      "assets/exercises/everkinetic-0051-tension.svg",
      "assets/exercises/everkinetic-0051-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "push-up": {
    "label": "Push-up",
    "photos": [
      "assets/exercises/everkinetic-0077-tension.svg",
      "assets/exercises/everkinetic-0077-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dumbbell bench press": {
    "label": "Dumbbell bench press",
    "photos": [
      "assets/exercises/everkinetic-0055-tension.svg",
      "assets/exercises/everkinetic-0055-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "incline dumbbell press": {
    "label": "Incline dumbbell press",
    "photos": [
      "assets/exercises/everkinetic-0061-tension.svg",
      "assets/exercises/everkinetic-0061-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "chest press machine": {
    "label": "Chest press machine",
    "photos": [
      "assets/exercises/everkinetic-0066-tension.svg",
      "assets/exercises/everkinetic-0066-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable fly": {
    "label": "Cable fly",
    "photos": [
      "assets/exercises/everkinetic-0048-tension.svg",
      "assets/exercises/everkinetic-0048-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "pec deck fly": {
    "label": "Pec deck fly",
    "photos": [
      "assets/exercises/workout-guide-pec-deck.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dip": {
    "label": "Dip",
    "photos": [
      "assets/exercises/everkinetic-0172-tension.svg",
      "assets/exercises/everkinetic-0172-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "close-grip bench press": {
    "label": "Close-grip bench press",
    "photos": [
      "assets/exercises/everkinetic-0049-tension.svg",
      "assets/exercises/everkinetic-0049-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "overhead press": {
    "label": "Overhead press",
    "photos": [
      "assets/exercises/workout-guide-overhead-press.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "seated dumbbell shoulder press": {
    "label": "Seated dumbbell shoulder press",
    "photos": [
      "assets/exercises/workout-guide-seated-dumbbell-press.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "arnold press": {
    "label": "Arnold press",
    "photos": [
      "assets/exercises/workout-guide-arnold-press.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/arnold-press",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "lateral raise": {
    "label": "Lateral raise",
    "photos": [
      "assets/exercises/everkinetic-0018-tension.svg",
      "assets/exercises/everkinetic-0018-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable lateral raise": {
    "label": "Cable lateral raise",
    "photos": [
      "assets/exercises/workout-guide-cable-lateral-raise.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-lateral-raise",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "front raise": {
    "label": "Front raise",
    "photos": [
      "assets/exercises/everkinetic-0033-tension.svg",
      "assets/exercises/everkinetic-0033-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "upright row": {
    "label": "Upright row",
    "photos": [
      "assets/exercises/everkinetic-0014-tension.svg",
      "assets/exercises/everkinetic-0014-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "face pull": {
    "label": "Face pull",
    "photos": [
      "assets/exercises/workout-guide-face-pull.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "rear delt fly": {
    "label": "Rear delt fly",
    "photos": [
      "assets/exercises/workout-guide-rear-delt-fly.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rear-delt-fly",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "shrug": {
    "label": "Shrug",
    "photos": [
      "assets/exercises/workout-guide-shrug.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/shrug",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "pull-up": {
    "label": "Pull-up",
    "photos": [
      "assets/exercises/everkinetic-0087-tension.svg",
      "assets/exercises/everkinetic-0087-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "chin-up": {
    "label": "Chin-up",
    "photos": [
      "assets/exercises/everkinetic-0090-tension.svg",
      "assets/exercises/everkinetic-0090-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "lat pulldown": {
    "label": "Lat pulldown",
    "photos": [
      "assets/exercises/everkinetic-0093-tension.svg",
      "assets/exercises/everkinetic-0093-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "close-grip lat pulldown": {
    "label": "Close-grip lat pulldown",
    "photos": [
      "assets/exercises/everkinetic-0096-tension.svg",
      "assets/exercises/everkinetic-0096-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "seated cable row": {
    "label": "Seated cable row",
    "photos": [
      "assets/exercises/everkinetic-0025-tension.svg",
      "assets/exercises/everkinetic-0025-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "chest-supported row": {
    "label": "Chest-supported row",
    "photos": [
      "assets/exercises/workout-guide-chest-supported-row.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chest-supported-row",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "barbell row": {
    "label": "Barbell row",
    "photos": [
      "assets/exercises/everkinetic-0026-tension.svg",
      "assets/exercises/everkinetic-0026-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-arm dumbbell row": {
    "label": "Single-arm dumbbell row",
    "photos": [
      "assets/exercises/workout-guide-one-arm-dumbbell-row.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "t-bar row": {
    "label": "T-bar row",
    "photos": [
      "assets/exercises/everkinetic-0029-tension.svg",
      "assets/exercises/everkinetic-0029-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "inverted row": {
    "label": "Inverted row",
    "photos": [
      "assets/exercises/everkinetic-0086-tension.svg",
      "assets/exercises/everkinetic-0086-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "straight-arm pulldown": {
    "label": "Straight-arm pulldown",
    "photos": [
      "assets/exercises/everkinetic-0092-tension.svg",
      "assets/exercises/everkinetic-0092-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dumbbell bicep curl": {
    "label": "Dumbbell bicep curl",
    "photos": [
      "assets/exercises/everkinetic-0224-tension.svg",
      "assets/exercises/everkinetic-0224-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hammer curl": {
    "label": "Hammer curl",
    "photos": [
      "assets/exercises/everkinetic-0227-tension.svg",
      "assets/exercises/everkinetic-0227-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "preacher curl": {
    "label": "Preacher curl",
    "photos": [
      "assets/exercises/everkinetic-0236-tension.svg",
      "assets/exercises/everkinetic-0236-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable curl": {
    "label": "Cable curl",
    "photos": [
      "assets/exercises/everkinetic-0212-tension.svg",
      "assets/exercises/everkinetic-0212-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "concentration curl": {
    "label": "Concentration curl",
    "photos": [
      "assets/exercises/everkinetic-0220-tension.svg",
      "assets/exercises/everkinetic-0220-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "tricep pushdown": {
    "label": "Tricep pushdown",
    "photos": [
      "assets/exercises/everkinetic-0205-tension.svg",
      "assets/exercises/everkinetic-0205-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "overhead tricep extension": {
    "label": "Overhead tricep extension",
    "photos": [
      "assets/exercises/workout-guide-overhead-tricep-extension.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-tricep-extension",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "skull crusher": {
    "label": "Skull crusher",
    "photos": [
      "assets/exercises/everkinetic-0183-tension.svg",
      "assets/exercises/everkinetic-0183-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "tricep kickback": {
    "label": "Tricep kickback",
    "photos": [
      "assets/exercises/everkinetic-0204-tension.svg",
      "assets/exercises/everkinetic-0204-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "machine row": {
    "label": "Machine row",
    "photos": [
      "assets/exercises/workout-guide-machine-row.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "machine shoulder press": {
    "label": "Machine shoulder press",
    "photos": [
      "assets/exercises/workout-guide-machine-shoulder-press.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "landmine press": {
    "label": "Landmine press",
    "photos": [
      "assets/exercises/workout-guide-landmine-press.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "reverse pec deck": {
    "label": "Reverse pec deck",
    "photos": [
      "assets/exercises/workout-guide-reverse-pec-deck.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/reverse-pec-deck",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "farmer carry": {
    "label": "Farmer carry",
    "photos": [
      "assets/exercises/workout-guide-farmer-carry.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable woodchop": {
    "label": "Cable woodchop",
    "photos": [
      "assets/exercises/workout-guide-cable-woodchop.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-woodchop",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-arm cable row": {
    "label": "Single-arm cable row",
    "photos": [
      "assets/exercises/workout-guide-single-arm-cable-row.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-arm-cable-row",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "back squat": {
    "label": "Back squat",
    "photos": [
      "assets/exercises/everkinetic-0122-tension.svg",
      "assets/exercises/everkinetic-0122-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "front squat": {
    "label": "Front squat",
    "photos": [
      "assets/exercises/everkinetic-0138-tension.svg",
      "assets/exercises/everkinetic-0138-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "goblet squat": {
    "label": "Goblet squat",
    "photos": [
      "assets/exercises/workout-guide-goblet-squat.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "leg press": {
    "label": "Leg press",
    "photos": [
      "assets/exercises/everkinetic-0127-tension.svg",
      "assets/exercises/everkinetic-0127-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "bulgarian split squat": {
    "label": "Bulgarian split squat",
    "photos": [
      "assets/exercises/workout-guide-bulgarian-split-squat.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "walking lunge": {
    "label": "Walking lunge",
    "photos": [
      "assets/exercises/everkinetic-0121-tension.svg",
      "assets/exercises/everkinetic-0121-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "reverse lunge": {
    "label": "Reverse lunge",
    "photos": [
      "assets/exercises/everkinetic-0129-tension.svg",
      "assets/exercises/everkinetic-0129-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "step-up": {
    "label": "Step-up",
    "photos": [
      "assets/exercises/everkinetic-0137-tension.svg",
      "assets/exercises/everkinetic-0137-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "romanian deadlift": {
    "label": "Romanian deadlift",
    "photos": [
      "assets/exercises/everkinetic-0118-tension.svg",
      "assets/exercises/everkinetic-0118-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "conventional deadlift": {
    "label": "Conventional deadlift",
    "photos": [
      "assets/exercises/everkinetic-0099-tension.svg",
      "assets/exercises/everkinetic-0099-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "sumo deadlift": {
    "label": "Sumo deadlift",
    "photos": [
      "assets/exercises/workout-guide-sumo-deadlift.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/sumo-deadlift",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hip thrust": {
    "label": "Hip thrust",
    "photos": [
      "assets/exercises/workout-guide-hip-thrust.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "glute bridge": {
    "label": "Glute bridge",
    "photos": [
      "assets/exercises/everkinetic-0109-tension.svg",
      "assets/exercises/everkinetic-0109-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "leg extension": {
    "label": "Leg extension",
    "photos": [
      "assets/exercises/everkinetic-0142-tension.svg",
      "assets/exercises/everkinetic-0142-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "lying leg curl": {
    "label": "Lying leg curl",
    "photos": [
      "assets/exercises/everkinetic-0117-tension.svg",
      "assets/exercises/everkinetic-0117-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "seated leg curl": {
    "label": "Seated leg curl",
    "photos": [
      "assets/exercises/everkinetic-0119-tension.svg",
      "assets/exercises/everkinetic-0119-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "standing calf raise": {
    "label": "Standing calf raise",
    "photos": [
      "assets/exercises/everkinetic-0282-tension.svg",
      "assets/exercises/everkinetic-0282-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "seated calf raise": {
    "label": "Seated calf raise",
    "photos": [
      "assets/exercises/everkinetic-0279-tension.svg",
      "assets/exercises/everkinetic-0279-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "good morning": {
    "label": "Good morning",
    "photos": [
      "assets/exercises/everkinetic-0101-tension.svg",
      "assets/exercises/everkinetic-0101-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hack squat": {
    "label": "Hack squat",
    "photos": [
      "assets/exercises/everkinetic-0123-tension.svg",
      "assets/exercises/everkinetic-0123-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "trap bar deadlift": {
    "label": "Trap bar deadlift",
    "photos": [
      "assets/exercises/workout-guide-trap-bar-deadlift.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/trap-bar-deadlift",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-leg romanian deadlift": {
    "label": "Single-leg Romanian deadlift",
    "photos": [
      "assets/exercises/workout-guide-single-leg-romanian-deadlift.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "curtsy lunge": {
    "label": "Curtsy lunge",
    "photos": [
      "assets/exercises/workout-guide-curtsy-lunge.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/curtsy-lunge",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hip abduction machine": {
    "label": "Hip abduction machine",
    "photos": [
      "assets/exercises/workout-guide-hip-abduction-machine.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hip adduction machine": {
    "label": "Hip adduction machine",
    "photos": [
      "assets/exercises/workout-guide-hip-adduction-machine.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-adduction-machine",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable kickback": {
    "label": "Cable kickback",
    "photos": [
      "assets/exercises/everkinetic-0112-tension.svg",
      "assets/exercises/everkinetic-0112-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "pistol squat": {
    "label": "Pistol squat",
    "photos": [
      "assets/exercises/workout-guide-pistol-squat.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pistol-squat",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "wall sit": {
    "label": "Wall sit",
    "photos": [
      "assets/exercises/workout-guide-wall-sit.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "kettlebell swing": {
    "label": "Kettlebell swing",
    "photos": [
      "assets/exercises/workout-guide-kettlebell-swing.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kettlebell-swing",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "nordic hamstring curl": {
    "label": "Nordic hamstring curl",
    "photos": [
      "assets/exercises/workout-guide-nordic-hamstring-curl.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "split squat": {
    "label": "Split squat",
    "photos": [
      "assets/exercises/workout-guide-split-squat.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cossack squat": {
    "label": "Cossack squat",
    "photos": [
      "assets/exercises/workout-guide-cossack-squat.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cossack-squat",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "step-down": {
    "label": "Step-down",
    "photos": [
      "assets/exercises/workout-guide-step-down.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/step-down",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "donkey kick": {
    "label": "Donkey kick",
    "photos": [
      "assets/exercises/workout-guide-donkey-kick.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/donkey-kick",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "fire hydrant": {
    "label": "Fire hydrant",
    "photos": [
      "assets/exercises/workout-guide-fire-hydrant.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/fire-hydrant",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "clamshell": {
    "label": "Clamshell",
    "photos": [
      "assets/exercises/workout-guide-clamshell.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/clamshell",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "monster walk": {
    "label": "Monster walk",
    "photos": [
      "assets/exercises/workout-guide-banded-monster-walk.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-monster-walk",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "plank": {
    "label": "Plank",
    "photos": [
      "assets/exercises/workout-guide-plank.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "side plank": {
    "label": "Side plank",
    "photos": [
      "assets/exercises/everkinetic-0113-tension.svg",
      "assets/exercises/everkinetic-0113-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dead bug": {
    "label": "Dead bug: tabletop and opposite-limb extension references",
    "photos": [
      "assets/exercises/ai-line-dead-bug.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "bird dog": {
    "label": "Bird dog",
    "photos": [
      "assets/exercises/workout-guide-bird-dog.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "pallof press": {
    "label": "Pallof press: standing resistance-band variation",
    "photos": [
      "assets/exercises/ai-line-pallof-press.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "hollow hold": {
    "label": "Hollow hold",
    "photos": [
      "assets/exercises/workout-guide-hollow-body-hold.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hollow-body-hold",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "mountain climber": {
    "label": "Mountain climber",
    "photos": [
      "assets/exercises/workout-guide-mountain-climber.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "russian twist": {
    "label": "Russian twist",
    "photos": [
      "assets/exercises/workout-guide-russian-twist.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "bicycle crunch": {
    "label": "Bicycle crunch",
    "photos": [
      "assets/exercises/everkinetic-0284-tension.svg",
      "assets/exercises/everkinetic-0284-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cable crunch": {
    "label": "Cable crunch",
    "photos": [
      "assets/exercises/everkinetic-0288-tension.svg",
      "assets/exercises/everkinetic-0288-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hanging leg raise": {
    "label": "Hanging leg raise",
    "photos": [
      "assets/exercises/workout-guide-hanging-leg-raise.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-leg-raise",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "ab wheel rollout": {
    "label": "Ab wheel rollout",
    "photos": [
      "assets/exercises/everkinetic-0285-tension.svg",
      "assets/exercises/everkinetic-0285-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "wood chop": {
    "label": "Wood chop",
    "photos": [
      "assets/exercises/workout-guide-cable-woodchop.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-woodchop",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "reverse crunch": {
    "label": "Reverse crunch",
    "photos": [
      "assets/exercises/everkinetic-0287-tension.svg",
      "assets/exercises/everkinetic-0287-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "v-up": {
    "label": "V-up",
    "photos": [
      "assets/exercises/workout-guide-v-up.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/v-up",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "flutter kick": {
    "label": "Flutter kick",
    "photos": [
      "assets/exercises/workout-guide-flutter-kick.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/flutter-kick",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "superman": {
    "label": "Superman",
    "photos": [
      "assets/exercises/workout-guide-superman.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/superman",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "back extension": {
    "label": "Back extension",
    "photos": [
      "assets/exercises/everkinetic-0103-tension.svg",
      "assets/exercises/everkinetic-0103-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "copenhagen plank": {
    "label": "Copenhagen plank",
    "photos": [
      "assets/exercises/workout-guide-copenhagen-plank.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/copenhagen-plank",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "treadmill incline walk": {
    "label": "Treadmill incline walk",
    "photos": [
      "assets/exercises/workout-guide-treadmill-incline-walk.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "rowing machine": {
    "label": "Rowing machine",
    "photos": [
      "assets/exercises/workout-guide-rowing.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "elliptical": {
    "label": "Elliptical",
    "photos": [
      "assets/exercises/workout-guide-elliptical.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "stair climber": {
    "label": "Stair climber",
    "photos": [
      "assets/exercises/workout-guide-stair-climber.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "jump rope": {
    "label": "Jump rope",
    "photos": [
      "assets/exercises/workout-guide-jump-rope.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jump-rope",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "assault bike": {
    "label": "Assault bike",
    "photos": [
      "assets/exercises/workout-guide-assault-bike.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assault-bike",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "ski erg": {
    "label": "Ski erg",
    "photos": [
      "assets/exercises/workout-guide-skierg.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/skierg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "battle ropes": {
    "label": "Battle ropes",
    "photos": [
      "assets/exercises/workout-guide-battle-ropes.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/battle-ropes",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "jumping jack": {
    "label": "Jumping jack",
    "photos": [
      "assets/exercises/workout-guide-jumping-jack.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "burpee": {
    "label": "Burpee",
    "photos": [
      "assets/exercises/workout-guide-burpee.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/burpee",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "barbell bicep curl": {
    "label": "Barbell bicep curl",
    "photos": [
      "assets/exercises/everkinetic-0211-tension.svg",
      "assets/exercises/everkinetic-0211-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "stability ball crunch": {
    "label": "Stability ball crunch",
    "photos": [
      "assets/exercises/everkinetic-0295-tension.svg",
      "assets/exercises/everkinetic-0295-relaxation.svg"
    ],
    "author": "Everkinetic / Greg Priday",
    "source": "https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "glute ham raise": {
    "label": "Glute-ham raise",
    "photos": [
      "assets/exercises/ai-line-glute-ham-raise.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "box jump": {
    "label": "Box jump",
    "photos": [
      "assets/exercises/ai-line-box-jump.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "broad jump": {
    "label": "Standing broad jump",
    "photos": [
      "assets/exercises/ai-line-broad-jump.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "sled push": {
    "label": "Sled push",
    "photos": [
      "assets/exercises/ai-line-sled-push.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "sled pull": {
    "label": "Forward harness sled pull",
    "photos": [
      "assets/exercises/ai-line-sled-pull.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "turkish get-up": {
    "label": "Turkish get-up: supported seated transition only",
    "photos": [
      "assets/exercises/ai-line-turkish-get-up.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Only the supported seated transition is shown, not the complete get-up. Verify technique with a qualified trainer."
  },
  "sit-up": {
    "label": "Sit-up: lowering and partial-rise reference positions",
    "photos": [
      "assets/exercises/ai-line-sit-up.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. The raised pose is a partial rise, not a full sit-up sequence. Verify technique with a qualified trainer."
  },
  "treadmill walk": {
    "label": "Treadmill walking",
    "photos": [
      "assets/exercises/workout-guide-walking.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "treadmill run": {
    "label": "Treadmill running",
    "photos": [
      "assets/exercises/workout-guide-running.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "cycling": {
    "label": "Outdoor cycling",
    "photos": [
      "assets/exercises/ai-line-cycling.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "exercise bike": {
    "label": "Stationary cycling: spin-bike example",
    "photos": [
      "assets/exercises/workout-guide-cycling.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "spin bike": {
    "label": "Spin-bike cycling",
    "photos": [
      "assets/exercises/workout-guide-cycling.svg"
    ],
    "author": "Bryl Lim",
    "source": "https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hiit intervals": {
    "label": "HIIT: example movements; intensity and intervals vary",
    "photos": [
      "assets/exercises/ai-line-hiit-intervals.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Example movements, not a timed HIIT program. Verify technique with a qualified trainer."
  },
  "swimming": {
    "label": "Freestyle swimming example",
    "photos": [
      "assets/exercises/ai-line-swimming.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "shadow boxing": {
    "label": "Shadow-boxing jab",
    "photos": [
      "assets/exercises/ai-line-shadow-boxing.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "heavy bag work": {
    "label": "Heavy Bag Work",
    "photos": [
      "assets/exercises/ai-line-heavy-bag-work.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "ruck march": {
    "label": "Ruck March",
    "photos": [
      "assets/exercises/ai-line-ruck-march.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "power walk": {
    "label": "Power Walk",
    "photos": [
      "assets/exercises/ai-line-power-walk.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "dance cardio": {
    "label": "Dance cardio: example dance step",
    "photos": [
      "assets/exercises/ai-line-dance-cardio.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "zumba": {
    "label": "Zumba: example dance-fitness step",
    "photos": [
      "assets/exercises/ai-line-zumba.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "aerobics class": {
    "label": "Aerobics class: example low-impact step",
    "photos": [
      "assets/exercises/ai-line-aerobics-class.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "circuit training": {
    "label": "Circuit training: example stations, not a full routine",
    "photos": [
      "assets/exercises/ai-line-circuit-training.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Example stations, not a prescribed routine. Verify technique with a qualified trainer."
  },
  "outdoor run": {
    "label": "Outdoor Run",
    "photos": [
      "assets/exercises/ai-line-outdoor-run.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "outdoor walk": {
    "label": "Outdoor Walk",
    "photos": [
      "assets/exercises/ai-line-outdoor-walk.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "lap swim": {
    "label": "Lap swimming: freestyle example",
    "photos": [
      "assets/exercises/ai-line-swimming.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "suitcase carry": {
    "label": "Single-arm dumbbell suitcase carry",
    "photos": [
      "assets/exercises/ai-line-suitcase-carry.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "sled sprint": {
    "label": "Resisted sled-push sprint: representative poses",
    "photos": [
      "assets/exercises/ai-line-sled-push.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "hiking": {
    "label": "Hiking",
    "photos": [
      "assets/exercises/ai-line-hiking.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "single-leg press": {
    "label": "Single-leg press: reference positions",
    "photos": [
      "assets/exercises/ai-line-single-leg-press.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. These poses do not show a complete repetition. Verify technique with a qualified trainer."
  },
  "reverse hyperextension": {
    "label": "Reverse hyperextension (bench variation)",
    "photos": [
      "assets/exercises/ai-line-reverse-hyperextension.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "swiss ball hamstring curl": {
    "label": "Swiss-ball hamstring curl",
    "photos": [
      "assets/exercises/ai-line-swiss-ball-hamstring-curl.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "kneeling lat prayer": {
    "label": "Kneeling lat prayer: bench-supported stretch",
    "photos": [
      "assets/exercises/ai-line-kneeling-lat-prayer.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  },
  "stir the pot": {
    "label": "Stir the pot: forearm-plank reference positions",
    "photos": [
      "assets/exercises/ai-line-stir-the-pot.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Small forearm circles are indicated, not a complete circular movement sequence. Verify technique with a qualified trainer."
  },
  "toe touch": {
    "label": "Supine toe-touch abdominal crunch",
    "photos": [
      "assets/exercises/ai-line-toe-touch.webp"
    ],
    "author": "AI-generated for Transformation Tracker",
    "source": null,
    "license": "AI-generated artwork (rights not assessed)",
    "licenseUrl": null,
    "aiGenerated": true,
    "generatedForApp": true,
    "note": "AI-generated illustration, not coach-reviewed; reference poses only, not complete movement instruction. Verify technique with a qualified trainer."
  }
}
