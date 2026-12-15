// Plan Jeffa Nipparda „Daily Arm Training Program”, wpisany na sztywno.
// sets: 'arm' = liczba serii zależna od tygodnia (2 / 3 / 4 / 4), liczba = stała.

export const START_DEFAULT = '2026-12-08';

export const EXERCISES = {
  preacher_curl:     { name: 'DB Preacher Curl', group: 'biceps' },
  bayesian_curl:     { name: 'Bayesian Curl', group: 'biceps', cable: true },
  chin_ups:          { name: 'Chin-Ups', group: 'biceps', bw: true },
  incline_curl:      { name: 'Incline DB Curl', group: 'biceps' },
  hammer_curl:       { name: 'Hammer Curl', group: 'biceps' },
  high_cable_curl:   { name: 'High Cable Curl', group: 'biceps', cable: true },
  strict_curl:       { name: 'Strict Curl', group: 'biceps' },

  skullcrusher:      { name: 'Skullcrusher', group: 'triceps' },
  pressdown:         { name: 'Triceps Pressdown', group: 'triceps', cable: true },
  cg_pushups:        { name: 'Close-Grip Pushups', group: 'triceps', bw: true },
  cable_kickback:    { name: 'Cable Triceps Kickback', group: 'triceps', cable: true },
  oh_cable_ext:      { name: 'Overhead Cable Extension', group: 'triceps', cable: true },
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
  cable_crunch:      { name: 'Cable Crunch', group: 'inne', cable: true },
  frontal_pulldown:  { name: 'Frontal Pulldown', group: 'inne', note: 'bez zginania łokcia', cable: true },
  cable_flye:        { name: 'Low-To-High Cable Flye', group: 'inne', cable: true },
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

// ---------- zamienniki ----------
// Ćwiczenia, które nie są w planie, ale można je wybrać zamiast oryginału.
const X = {
  // biceps
  cable_preacher:    { name: 'Cable Preacher Curl', group: 'biceps', cable: true },
  ez_preacher:       { name: 'EZ-Bar Preacher Curl', group: 'biceps' },
  machine_preacher:  { name: 'Machine Preacher Curl', group: 'biceps' },
  cable_curl:        { name: 'Cable Curl (drążek)', group: 'biceps', cable: true },
  single_cable_curl: { name: 'Single-Arm Cable Curl', group: 'biceps', cable: true },
  lying_cable_curl:  { name: 'Lying Cable Curl', group: 'biceps', cable: true },
  db_curl:           { name: 'DB Curl', group: 'biceps' },
  ez_curl:           { name: 'EZ-Bar Curl', group: 'biceps' },
  rope_hammer:       { name: 'Rope Hammer Curl', group: 'biceps', cable: true },
  cross_hammer:      { name: 'Cross-Body Hammer Curl', group: 'biceps' },
  sup_pulldown:      { name: 'Supinated Lat Pulldown', group: 'biceps', cable: true },
  assisted_chin:     { name: 'Assisted Chin-Ups', group: 'biceps' },
  // triceps
  cable_skull:       { name: 'Cable Skullcrusher', group: 'triceps', cable: true },
  ez_skull:          { name: 'EZ-Bar Skullcrusher', group: 'triceps' },
  db_skull:          { name: 'DB Skullcrusher', group: 'triceps' },
  rope_pressdown:    { name: 'Rope Pressdown', group: 'triceps', cable: true },
  vbar_pressdown:    { name: 'V-Bar Pressdown', group: 'triceps', cable: true },
  single_pressdown:  { name: 'Single-Arm Pressdown', group: 'triceps', cable: true },
  cross_pressdown:   { name: 'Cross-Body Cable Extension', group: 'triceps', cable: true },
  single_oh_cable:   { name: 'Single-Arm Overhead Cable Extension', group: 'triceps', cable: true },
  db_oh_ext:         { name: 'DB Overhead Extension', group: 'triceps' },
  db_kickback:       { name: 'DB Kickback', group: 'triceps' },
  dips:              { name: 'Dips', group: 'triceps', bw: true },
  smith_cg_bench:    { name: 'Smith Close-Grip Bench', group: 'triceps' },
  // reszta
  cable_pullover:    { name: 'Cable Pullover', group: 'inne', cable: true },
  db_pullover:       { name: 'DB Pullover', group: 'inne' },
  cable_kelso:       { name: 'Cable Kelso Shrug', group: 'inne', cable: true },
  db_kelso:          { name: 'Chest-Supported DB Kelso Shrug', group: 'inne' },
  cable_lateral:     { name: 'Cable Lateral Raise', group: 'inne', cable: true },
  machine_lateral:   { name: 'Machine Lateral Raise', group: 'inne' },
  cable_crossover:   { name: 'Cable Crossover', group: 'inne', cable: true },
  db_flye:           { name: 'DB Flye', group: 'inne' },
  cable_shrug:       { name: 'Cable Shrug', group: 'inne', cable: true },
  db_shrug:          { name: 'DB Shrug', group: 'inne' },
  seated_calf:       { name: 'Seated Calf Raise', group: 'inne' },
  leg_press_calf:    { name: 'Leg Press Calf Raise', group: 'inne' },
  hack_squat:        { name: 'Hack Squat', group: 'inne' },
  leg_press:         { name: 'Leg Press', group: 'inne' },
  seated_leg_curl:   { name: 'Seated Leg Curl', group: 'inne' },
  cable_abduction:   { name: 'Cable Hip Abduction', group: 'inne', cable: true },
  machine_crunch:    { name: 'Machine Crunch', group: 'inne' },
  leg_raise:         { name: 'Hanging Leg Raise', group: 'inne', bw: true },
  lat_pulldown:      { name: 'Lat Pulldown', group: 'inne', cable: true },
  straight_pulldown: { name: 'Straight-Arm Pulldown', group: 'inne', cable: true },
  db_incline_flye:   { name: 'Incline DB Flye', group: 'inne' },
  cable_row:         { name: 'Seated Cable Row', group: 'inne', cable: true },
  cable_rear_delt:   { name: 'Cable Rear Delt Flye', group: 'inne', cable: true },
  reverse_pec_deck:  { name: 'Reverse Pec Deck', group: 'inne' },
  split_squat:       { name: 'Bulgarian Split Squat', group: 'inne' },
  db_rdl:            { name: 'DB RDL', group: 'inne' },
  back_extension:    { name: 'Back Extension', group: 'inne' },
  single_leg_ext:    { name: 'Single-Leg Extension', group: 'inne' },
};
Object.assign(EXERCISES, X);

// Zamienniki dla każdego ćwiczenia z planu; wersje na wyciągu pierwsze.
export const ALTS = {
  preacher_curl:    ['cable_preacher', 'ez_preacher', 'machine_preacher'],
  bayesian_curl:    ['single_cable_curl', 'incline_curl', 'db_curl'],
  chin_ups:         ['sup_pulldown', 'assisted_chin'],
  incline_curl:     ['bayesian_curl', 'single_cable_curl', 'lying_cable_curl'],
  hammer_curl:      ['rope_hammer', 'cross_hammer'],
  high_cable_curl:  ['lying_cable_curl', 'cable_curl', 'db_curl'],
  strict_curl:      ['cable_curl', 'ez_curl', 'db_curl'],
  skullcrusher:     ['cable_skull', 'ez_skull', 'db_skull'],
  pressdown:        ['rope_pressdown', 'vbar_pressdown', 'single_pressdown'],
  cg_pushups:       ['dips', 'vbar_pressdown', 'cg_bench'],
  cable_kickback:   ['cross_pressdown', 'single_pressdown', 'db_kickback'],
  oh_cable_ext:     ['single_oh_cable', 'cable_skull', 'db_oh_ext'],
  cg_bench:         ['smith_cg_bench', 'dips', 'cable_skull'],
  lat_pullover:     ['cable_pullover', 'straight_pulldown', 'db_pullover'],
  tbar_kelso:       ['cable_kelso', 'db_kelso'],
  prime_row_kelso:  ['cable_kelso', 'db_kelso', 'cable_row'],
  lateral_raise:    ['cable_lateral', 'machine_lateral'],
  pec_deck:         ['cable_crossover', 'db_flye'],
  shrug:            ['cable_shrug', 'db_shrug'],
  calf_raise:       ['seated_calf', 'leg_press_calf'],
  belt_squat:       ['hack_squat', 'leg_press'],
  leg_curl:         ['seated_leg_curl'],
  hip_abduction:    ['cable_abduction'],
  cable_crunch:     ['machine_crunch', 'leg_raise'],
  frontal_pulldown: ['lat_pulldown', 'straight_pulldown'],
  cable_flye:       ['cable_crossover', 'db_incline_flye'],
  rear_delt_flye:   ['cable_rear_delt', 'reverse_pec_deck'],
  lunge:            ['split_squat'],
  rdl:              ['db_rdl', 'back_extension'],
  leg_extension:    ['single_leg_ext'],
};

// Własne ćwiczenia wpisane w apce (wczytywane z ustawień).
export const CUSTOM = {};
export const ex = (id) => EXERCISES[id] || CUSTOM[id] || { name: id, group: 'inne' };
export const PLAN_IDS = new Set(Object.values(DAYS).flatMap((d) => d.items.map((i) => i.ex)));
