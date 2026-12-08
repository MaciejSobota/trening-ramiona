// Plan Jeffa Nipparda „Daily Arm Training Program”, wpisany na sztywno.
// sets: 'arm' = liczba serii zależna od tygodnia (2 / 3 / 4 / 4), liczba = stała.

export const START_DEFAULT = '2026-12-08';

export const EXERCISES = {
  preacher_curl:     { name: 'DB Preacher Curl', group: 'biceps' },
  bayesian_curl:     { name: 'Bayesian Curl', group: 'biceps' },
  chin_ups:          { name: 'Chin-Ups', group: 'biceps', bw: true },
  incline_curl:      { name: 'Incline DB Curl', group: 'biceps' },
  hammer_curl:       { name: 'Hammer Curl', group: 'biceps' },
  high_cable_curl:   { name: 'High Cable Curl', group: 'biceps' },
  strict_curl:       { name: 'Strict Curl', group: 'biceps' },

  skullcrusher:      { name: 'Skullcrusher', group: 'triceps' },
  pressdown:         { name: 'Triceps Pressdown', group: 'triceps' },
  cg_pushups:        { name: 'Close-Grip Pushups', group: 'triceps', bw: true },
  cable_kickback:    { name: 'Cable Triceps Kickback', group: 'triceps' },
  oh_cable_ext:      { name: 'Overhead Cable Extension', group: 'triceps' },
  cg_bench:          { name: 'Close-Grip Bench', group: 'triceps' },

  lat_pullover:      { name: 'Lat Pullover', group: 'inne' },
  tbar_kelso:        { name: 'T-Bar Kelso Shrug', group: 'inne' },
  lateral_raise:     { name: 'Lateral Raise', group: 'inne' },
  pec_deck:          { name: 'Pec Deck', group: 'inne' },
  shrug:             { name: 'Shrug', group: 'inne' },
  calf_raise:        { name: 'Standing Calf Raise', group: 'inne' },
  belt_squat:        { name: 'Belt Squat', group: 'inne' },
  leg_curl:          { name: 'Lying Leg Curl', group: 'inne' },
  hip_abduction:     { name: 'Hip Abduction', group: 'inne' },
  cable_crunch:      { name: 'Cable Crunch', group: 'inne' },
  frontal_pulldown:  { name: 'Frontal Pulldown', group: 'inne', note: 'bez zginania łokcia' },
  cable_flye:        { name: 'Low-To-High Cable Flye', group: 'inne' },
  prime_row_kelso:   { name: 'Prime Row Kelso Shrug', group: 'inne' },
  rear_delt_flye:    { name: 'Rear Delt Flye', group: 'inne' },
  lunge:             { name: 'Lunge', group: 'inne' },
  rdl:               { name: 'RDL', group: 'inne', note: 'lekko / rehab' },
  leg_extension:     { name: 'Leg Extension', group: 'inne' },
};

const A = 'arm';
const i = (ex, sets, lo, hi) => ({ ex, sets, lo, hi });

// klucz = Date.getDay(): 0 niedziela ... 6 sobota
export const DAYS = {
  1: { name: 'Poniedziałek', focus: 'Ramiona + góra', items: [
    i('preacher_curl', A, 8, 10), i('skullcrusher', A, 8, 10),
    i('lat_pullover', 3, 10, 15), i('tbar_kelso', 3, 10, 15),
    i('lateral_raise', 3, 10, 15), i('pec_deck', 4, 10, 15), i('shrug', 2, 10, 15),
  ]},
  2: { name: 'Wtorek', focus: 'Ramiona', items: [
    i('bayesian_curl', A, 10, 12), i('pressdown', A, 10, 12),
  ]},
  3: { name: 'Środa', focus: 'Ramiona + nogi', items: [
    i('chin_ups', A, 10, 20), i('cg_pushups', A, 10, 20),
    i('calf_raise', 4, 10, 15), i('belt_squat', 2, 5, 10),
    i('leg_curl', 2, 10, 15), i('hip_abduction', 2, 10, 15),
  ]},
  4: { name: 'Czwartek', focus: 'Ramiona', items: [
    i('incline_curl', A, 8, 10), i('cable_kickback', A, 8, 10), i('cable_crunch', 4, 10, 15),
  ]},
  5: { name: 'Piątek', focus: 'Ramiona + góra', items: [
    i('hammer_curl', A, 10, 12), i('oh_cable_ext', A, 10, 12),
    i('frontal_pulldown', 3, 10, 15), i('cable_flye', 4, 10, 15),
    i('prime_row_kelso', 3, 10, 15), i('lateral_raise', 4, 10, 15), i('rear_delt_flye', 4, 10, 15),
  ]},
  6: { name: 'Sobota', focus: 'Ramiona', items: [
    i('high_cable_curl', A, 15, 20), i('cable_kickback', A, 15, 20),
  ]},
  0: { name: 'Niedziela', focus: 'Ramiona + nogi', items: [
    i('strict_curl', A, 6, 8), i('cg_bench', A, 6, 8),
    i('calf_raise', 4, 10, 15), i('lunge', 1, 10, 15),
    i('rdl', 2, 10, 15), i('leg_extension', 3, 10, 15),
  ]},
};
