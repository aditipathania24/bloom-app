import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "./services/supabase";

/* ---------------------------------------------------------
   BLOOM — a cycle tracker
   Blossom Pink #FF6B9D · Sunset Coral #FF9770
   Sunny Yolk  #FFD23F · Lavender Bud #B892FF
   Cloud #FFF9F5 · Ink Plum #3D1F3D
   Phases: Menstrual #E63462 · Follicular #3EC9B0
           Ovulation #FFC93C · Luteal #9B72CF
--------------------------------------------------------- */

const PHASES = {
  menstrual: { name: "Menstrual", color: "#E63462", soft: "#FDE3EA", emoji: "🌸" },
  follicular: { name: "Follicular", color: "#3EC9B0", soft: "#E1F7F3", emoji: "🌱" },
  ovulation: { name: "Ovulation", color: "#FFC93C", soft: "#FFF6DC", emoji: "☀️" },
  luteal: { name: "Luteal", color: "#9B72CF", soft: "#F1E9FB", emoji: "🌙" },
};

const HEALTH_OPTIONS = ["PCOS/PCOD", "Thyroid condition", "Irregular cycles", "Endometriosis", "Other"];
const SLEEP_OPTIONS = ["<5 hrs", "5–7 hrs", "7–9 hrs", "9+ hrs"];
const STRESS_OPTIONS = ["Low", "Moderate", "High"];
const ACTIVITY_OPTIONS = ["Sedentary", "Lightly active", "Very active"];
const DIET_OPTIONS = ["No preference", "Vegetarian", "Eggetarian", "Vegan", "Non-vegetarian"];

// Each food item carries diet tags (nonveg/egg/dairy = true if it contains that)
// plus approximate kcal/protein(g) for one serving. Nutrition numbers are
// ballpark educational estimates, not lab-measured values — real dishes vary
// by portion and recipe, which is why the UI labels them "approx."
// Pools are 8 items deep per meal per phase so filtering down to Vegan (the
// strictest diet) still leaves 5+ genuinely different, non-repetitive options.
const FALLBACK_DATA = {
  menstrual: {
    dailySteps: "4,000–6,000 steps (gentle movement — rest is more valuable than hitting a number this week)",
    breakfast: [
      { name: "Moong dal cheela with mint chutney", emoji: "🥞", kcal: 180, protein: 9 },
      { name: "Warm oats with banana & cinnamon", emoji: "🥣", kcal: 220, protein: 6 },
      { name: "Poha with peanuts & lemon", emoji: "🍚", kcal: 250, protein: 6 },
      { name: "Ragi porridge with jaggery", emoji: "🥣", kcal: 200, protein: 5 },
      { name: "Vegetable daliya", emoji: "🌾", kcal: 190, protein: 6 },
      { name: "Masala oats with vegetables", emoji: "🥣", kcal: 210, protein: 7 },
      { name: "Boiled eggs with whole wheat toast", emoji: "🍳", kcal: 260, protein: 14, egg: true },
      { name: "Curd with mixed fruit", emoji: "🍨", kcal: 150, protein: 7, dairy: true },
    ],
    lunch: [
      { name: "Palak dal with steamed rice", emoji: "🍲", kcal: 320, protein: 12 },
      { name: "Beetroot & chickpea salad bowl", emoji: "🥗", kcal: 280, protein: 10 },
      { name: "Rajma with brown rice", emoji: "🍛", kcal: 380, protein: 14 },
      { name: "Chana masala with jeera rice", emoji: "🍛", kcal: 360, protein: 12 },
      { name: "Mixed vegetable curry with roti", emoji: "🫓", kcal: 300, protein: 8 },
      { name: "Khichdi with ghee & curd", emoji: "🍚", kcal: 350, protein: 10, dairy: true },
      { name: "Grilled paneer with sautéed greens", emoji: "🧀", kcal: 310, protein: 18, dairy: true },
      { name: "Vegetable pulao with raita", emoji: "🍚", kcal: 330, protein: 8, dairy: true },
    ],
    dinner: [
      { name: "Vegetable soup with whole grain toast", emoji: "🍜", kcal: 220, protein: 7 },
      { name: "Light dal khichdi", emoji: "🍚", kcal: 280, protein: 11 },
      { name: "Pan-seared tofu with stir-fried veggies", emoji: "🥡", kcal: 260, protein: 16 },
      { name: "Warm vegetable stew", emoji: "🍲", kcal: 210, protein: 6 },
      { name: "Moong sprouts salad", emoji: "🌱", kcal: 180, protein: 10 },
      { name: "Grilled fish with sautéed veggies", emoji: "🐟", kcal: 290, protein: 28, nonveg: true },
      { name: "Curd rice with pomegranate", emoji: "🍚", kcal: 260, protein: 8, dairy: true },
      { name: "Vegetable khichdi with a dollop of ghee", emoji: "🍚", kcal: 300, protein: 9, dairy: true },
    ],
    avoid: [{ name: "Excess caffeine", emoji: "☕" }, { name: "Salty snacks", emoji: "🥨" }, { name: "Alcohol", emoji: "🍷" }],
    yoga: [
      { name: "Child's Pose", emoji: "🧘‍♀️", benefit: "Releases lower back & pelvic tension", duration: "1-2 min", howTo: "Kneel, sit back on your heels, fold forward with arms extended, breathe slowly." },
      { name: "Reclined Butterfly", emoji: "🦋", benefit: "Eases cramping, opens hips", duration: "3-5 min", howTo: "Lie back, soles of feet together, knees relaxed outward, support with cushions." },
      { name: "Cat-Cow", emoji: "🐈", benefit: "Gentle spinal movement for cramp relief", duration: "8-10 rounds", howTo: "On all fours, inhale and arch your back, exhale and round your spine, moving slowly." },
      { name: "Supine Twist", emoji: "🌀", benefit: "Releases lower-back tension and eases bloating", duration: "1 min/side", howTo: "Lie down, drop both knees to one side, arms out wide, gaze the opposite way." },
    ],
    move: "Energy is lowest now — gentle walking or restorative stretching beats a hard workout.",
    selfCare: {
      physical: ["A hot water bottle on the lower belly eases cramping fast.", "A warm shower or gentle stretching loosens tight muscles."],
      emotional: ["It's okay to say no to plans this week — low energy isn't a character flaw.", "Mood dips are hormonal, not a verdict on how things are actually going."],
      sleep: ["Extra sleep this week isn't lazy — it's your body doing real repair work.", "A warm drink and dim lights an hour before bed help with cramp-related restlessness."],
    },
  },
  follicular: {
    dailySteps: "8,000–10,000 steps (energy is climbing — good week to move more)",
    breakfast: [
      { name: "Vegetable upma with peanuts", emoji: "🍲", kcal: 230, protein: 7 },
      { name: "Sprouted moong salad", emoji: "🌱", kcal: 180, protein: 10 },
      { name: "Besan chilla with tomato chutney", emoji: "🥞", kcal: 200, protein: 9 },
      { name: "Vegetable daliya", emoji: "🌾", kcal: 190, protein: 6 },
      { name: "Oats idli with sambar", emoji: "🍘", kcal: 210, protein: 8 },
      { name: "Stuffed vegetable paratha", emoji: "🫓", kcal: 260, protein: 7 },
      { name: "Egg bhurji with multigrain roti", emoji: "🍳", kcal: 280, protein: 16, egg: true },
      { name: "Greek yogurt with berries & granola", emoji: "🥣", kcal: 230, protein: 14, dairy: true },
    ],
    lunch: [
      { name: "Quinoa & roasted vegetable bowl", emoji: "🍚", kcal: 340, protein: 12 },
      { name: "Rajma chawal", emoji: "🍛", kcal: 380, protein: 14 },
      { name: "Stir-fried tofu with brown rice", emoji: "🍜", kcal: 320, protein: 17 },
      { name: "Chana salad with lemon dressing", emoji: "🥗", kcal: 260, protein: 11 },
      { name: "Sprouts & vegetable stir-fry", emoji: "🌱", kcal: 220, protein: 11 },
      { name: "Mixed dal with jeera rice", emoji: "🍚", kcal: 330, protein: 12 },
      { name: "Grilled chicken salad bowl", emoji: "🍗", kcal: 320, protein: 34, nonveg: true },
      { name: "Paneer tikka bowl", emoji: "🧀", kcal: 340, protein: 19, dairy: true },
    ],
    dinner: [
      { name: "Vegetable stir-fry with quinoa", emoji: "🍚", kcal: 300, protein: 10 },
      { name: "Moong dal with roti", emoji: "🫓", kcal: 290, protein: 11 },
      { name: "Baked sweet potato with chickpeas", emoji: "🍠", kcal: 310, protein: 11 },
      { name: "Light vegetable pulao", emoji: "🍛", kcal: 280, protein: 7 },
      { name: "Tofu & vegetable stir-fry", emoji: "🥡", kcal: 270, protein: 16 },
      { name: "Vegetable khichdi", emoji: "🍚", kcal: 280, protein: 9 },
      { name: "Grilled fish with broccoli", emoji: "🥦", kcal: 300, protein: 29, nonveg: true },
      { name: "Pan-seared paneer with broccoli", emoji: "🧀", kcal: 310, protein: 18, dairy: true },
    ],
    avoid: [{ name: "Heavily processed snacks", emoji: "🍟" }],
    yoga: [
      { name: "Sun Salutations", emoji: "☀️", benefit: "Builds heat as energy climbs", duration: "5-8 rounds", howTo: "Flow through the classic sequence at a steady, energizing pace." },
      { name: "Warrior II", emoji: "⚔️", benefit: "Builds strength for the energy climb", duration: "30-45 sec/side", howTo: "Wide stance, front knee bent, arms extended, gaze over your front hand." },
      { name: "Bridge Pose", emoji: "🌉", benefit: "Activates core and glutes", duration: "5 breaths x3", howTo: "Lie on your back, feet hip-width apart, lift hips, clasp hands beneath you." },
      { name: "Boat Pose", emoji: "🚣", benefit: "Builds core strength while energy is high", duration: "20-30 sec x3", howTo: "Balance on your sit bones, lift legs and chest into a V-shape." },
    ],
    move: "Energy and motivation typically peak here — a great window to try something new or lift heavier.",
    selfCare: {
      physical: ["Energy is climbing — ease back into movement you enjoy.", "Skin often looks its best now — good timing for a skincare routine."],
      emotional: ["Focus tends to be sharper — a good week to plan or start something new.", "Use the motivation boost, but don't overbook every evening."],
      sleep: ["Sleep needs often dip a little this week, but don't skip it entirely.", "A consistent wake time helps lock in the energy lift."],
    },
  },
  ovulation: {
    dailySteps: "9,000–11,000 steps (energy peak — a good week for your most active plans)",
    breakfast: [
      { name: "Smoothie bowl with berries & flax seeds", emoji: "🍓", kcal: 240, protein: 6 },
      { name: "Vegetable poha with peanuts", emoji: "🍚", kcal: 250, protein: 6 },
      { name: "Overnight oats with chia seeds", emoji: "🥣", kcal: 260, protein: 8 },
      { name: "Sprouted salad bowl", emoji: "🌱", kcal: 190, protein: 9 },
      { name: "Vegetable sandwich", emoji: "🥪", kcal: 230, protein: 7 },
      { name: "Ragi dosa with chutney", emoji: "🥞", kcal: 200, protein: 6 },
      { name: "Avocado toast with a boiled egg", emoji: "🥑", kcal: 290, protein: 12, egg: true },
      { name: "Fruit & nut yogurt parfait", emoji: "🍨", kcal: 240, protein: 10, dairy: true },
    ],
    lunch: [
      { name: "Quinoa salad with berries & greens", emoji: "🥗", kcal: 300, protein: 9 },
      { name: "Chickpea & cucumber salad", emoji: "🥒", kcal: 260, protein: 10 },
      { name: "Stir-fried vegetables with brown rice", emoji: "🍚", kcal: 300, protein: 8 },
      { name: "Lentil soup with a side salad", emoji: "🍲", kcal: 260, protein: 13 },
      { name: "Rajma salad bowl", emoji: "🥗", kcal: 290, protein: 12 },
      { name: "Tofu buddha bowl", emoji: "🥡", kcal: 310, protein: 16 },
      { name: "Grilled chicken with veggies", emoji: "🍗", kcal: 320, protein: 33, nonveg: true },
      { name: "Paneer & spinach bowl", emoji: "🧀", kcal: 330, protein: 19, dairy: true },
    ],
    dinner: [
      { name: "Light vegetable curry with rice", emoji: "🍛", kcal: 300, protein: 8 },
      { name: "Vegetable khichdi", emoji: "🍚", kcal: 280, protein: 9 },
      { name: "Stuffed bell peppers", emoji: "🫑", kcal: 260, protein: 9 },
      { name: "Tofu stir-fry with greens", emoji: "🥡", kcal: 270, protein: 16 },
      { name: "Lentil & vegetable curry", emoji: "🍲", kcal: 290, protein: 12 },
      { name: "Moong dal soup with veggies", emoji: "🍲", kcal: 220, protein: 11 },
      { name: "Grilled fish with steamed greens", emoji: "🐟", kcal: 290, protein: 28, nonveg: true },
      { name: "Paneer tikka with salad", emoji: "🧀", kcal: 310, protein: 18, dairy: true },
    ],
    avoid: [{ name: "Excess salt (mild bloating)", emoji: "🧂" }],
    yoga: [
      { name: "Warrior III", emoji: "🦅", benefit: "Uses peak strength & balance", duration: "20-30 sec/side", howTo: "Hinge forward on one leg, extend the other leg back, arms forward." },
      { name: "Wheel Pose", emoji: "🎡", benefit: "Energizing backbend for high-energy days", duration: "15-20 sec x2", howTo: "Lie back, hands by your ears, press up into a backbend gently." },
      { name: "Triangle Pose", emoji: "📐", benefit: "Full-body stretch and stamina", duration: "30 sec/side", howTo: "Wide stance, hinge at the hip, one hand down, one hand reaching up." },
      { name: "Camel Pose", emoji: "🐪", benefit: "Opens the chest, boosts energy circulation", duration: "20-30 sec", howTo: "Kneel, hands to heels, lift your chest and open the front body." },
    ],
    move: "Peak strength and stamina for most people — high-intensity workouts tend to feel best now.",
    selfCare: {
      physical: ["Stay a touch more hydrated — fluid needs tick up slightly.", "Mild ovulation twinges or bloating are normal — a heating pad helps."],
      emotional: ["Confidence and sociability often peak here — good week for important conversations.", "Libido often rises around now, worth knowing if that's relevant to you."],
      sleep: ["Twinges can disturb sleep for a night or two — a heating pad before bed helps.", "Body temperature rises slightly around ovulation — keep the room cool."],
    },
  },
  luteal: {
    dailySteps: "6,000–8,000 steps (taper gradually as your period approaches)",
    breakfast: [
      { name: "Oats with banana & walnuts", emoji: "🥣", kcal: 260, protein: 7 },
      { name: "Chia pudding with berries", emoji: "🍓", kcal: 220, protein: 6 },
      { name: "Multigrain toast with peanut butter", emoji: "🍞", kcal: 270, protein: 9 },
      { name: "Moong dal cheela with chutney", emoji: "🥞", kcal: 180, protein: 9 },
      { name: "Besan chilla with veggies", emoji: "🥞", kcal: 200, protein: 9 },
      { name: "Vegetable daliya", emoji: "🌾", kcal: 190, protein: 6 },
      { name: "Banana & nut smoothie", emoji: "🍌", kcal: 230, protein: 6 },
      { name: "Vegetable paratha with curd", emoji: "🫓", kcal: 280, protein: 8, dairy: true },
    ],
    lunch: [
      { name: "Sweet potato & chickpea bowl", emoji: "🍠", kcal: 320, protein: 11 },
      { name: "Brown rice with dal & sautéed spinach", emoji: "🍚", kcal: 340, protein: 12 },
      { name: "Quinoa bowl with roasted pumpkin", emoji: "🎃", kcal: 310, protein: 9 },
      { name: "Tofu & roasted vegetable bowl", emoji: "🥡", kcal: 300, protein: 16 },
      { name: "Rajma with brown rice", emoji: "🍛", kcal: 380, protein: 14 },
      { name: "Mixed vegetable curry with roti", emoji: "🫓", kcal: 300, protein: 8 },
      { name: "Grilled chicken with roasted veggies", emoji: "🍗", kcal: 320, protein: 33, nonveg: true },
      { name: "Vegetable khichdi with ghee", emoji: "🍚", kcal: 310, protein: 9, dairy: true },
    ],
    dinner: [
      { name: "Warm vegetable soup with toast", emoji: "🍜", kcal: 220, protein: 7 },
      { name: "Baked sweet potato with black beans", emoji: "🍠", kcal: 300, protein: 11 },
      { name: "Vegetable stew with brown rice", emoji: "🍲", kcal: 290, protein: 8 },
      { name: "Lentil soup with greens", emoji: "🍲", kcal: 250, protein: 12 },
      { name: "Tofu & vegetable curry", emoji: "🥡", kcal: 280, protein: 16 },
      { name: "Moong khichdi", emoji: "🍚", kcal: 270, protein: 10 },
      { name: "Khichdi with curd", emoji: "🍚", kcal: 300, protein: 10, dairy: true },
      { name: "Light paneer curry with roti", emoji: "🧀", kcal: 320, protein: 17, dairy: true },
    ],
    avoid: [{ name: "Sugar spikes", emoji: "🍬" }, { name: "Excess caffeine (worsens tenderness)", emoji: "☕" }],
    yoga: [
      { name: "Legs-Up-The-Wall", emoji: "🧘", benefit: "Calms nervous system, reduces bloating", duration: "5-10 min", howTo: "Lie near a wall, extend legs up it, arms relaxed by your sides." },
      { name: "Seated Forward Fold", emoji: "🙇‍♀️", benefit: "Soothing, introspective stretch", duration: "1-2 min", howTo: "Sit with legs extended, hinge forward from the hips, relax your neck." },
      { name: "Gentle Twist", emoji: "🌀", benefit: "Aids digestion as bloating rises", duration: "1 min/side", howTo: "Seated, twist your torso toward one side, hand on the floor behind you." },
      { name: "Child's Pose", emoji: "🧘‍♀️", benefit: "Grounding and calming before your period arrives", duration: "2-3 min", howTo: "Kneel and fold forward, resting your forehead on the mat, breathe deeply." },
    ],
    move: "Energy tapers through this phase — shift from moderate cardio to gentler movement as your period nears.",
    selfCare: {
      physical: ["PMS symptoms cluster in the back half of this phase — rest beats pushing through.", "Less caffeine and more water can noticeably ease bloating."],
      emotional: ["Irritability here is hormonal — journaling or naming it can take the sting out.", "This is a natural wind-down phase — lighter social plans are okay."],
      sleep: ["Progesterone can disrupt sleep quality — a wind-down routine helps more than usual.", "Sensitivity to caffeine often rises in this phase, so cut it off earlier."],
    },
  },
};

// ---------------------------------------------------------------------------
// Diet-specific dishes. FALLBACK_DATA holds the plant-based and a few dairy/egg
// dishes; DIET_EXTRA adds dairy-based, egg-based and non-vegetarian dishes for every
// phase and meal. dishesForDiet() then builds a DIFFERENT menu for each diet:
//   Vegan = plant-only · Vegetarian = dairy-led · Eggetarian = egg-led ·
//   Non-vegetarian = chicken/fish/mutton-led · No preference = a mix of all.
// Kcal/protein are approximate per-serving estimates.
// ---------------------------------------------------------------------------
const dish = (name, emoji, kcal, protein, tag) => ({
  name, emoji, kcal, protein,
  ...(tag === "dairy" ? { dairy: true } : tag === "egg" ? { egg: true } : tag === "fish" ? { nonveg: true, fish: true } : { nonveg: true }),
});
const DIET_EXTRA = {
  menstrual: {
    breakfast: [
      dish("Paneer bhurji with whole wheat toast", "🧀", 280, 16, "dairy"), dish("Warm milk oats with dates & almonds", "🥛", 300, 11, "dairy"), dish("Poha with curd & pomegranate", "🍚", 250, 8, "dairy"),
      dish("Spinach omelette with multigrain toast", "🍳", 270, 16, "egg"), dish("Masala egg bhurji with roti", "🍳", 290, 15, "egg"), dish("Boiled eggs with beetroot salad", "🥚", 220, 14, "egg"),
      dish("Chicken keema toast with spinach", "🍞", 310, 21, "meat"), dish("Chicken & vegetable sandwich", "🥪", 330, 24, "meat"), dish("Chicken sausage scramble with toast", "🍳", 340, 22, "meat"),
    ],
    lunch: [
      dish("Palak paneer with roti", "🧀", 340, 17, "dairy"), dish("Paneer bhurji with jeera rice", "🍛", 360, 18, "dairy"), dish("Dahi kadhi with rice", "🍚", 320, 9, "dairy"),
      dish("Egg curry with brown rice", "🥚", 380, 19, "egg"), dish("Egg fried rice with vegetables", "🍳", 360, 14, "egg"), dish("Masala omelette roti wrap", "🌯", 330, 16, "egg"),
      dish("Chicken curry with brown rice", "🍗", 420, 32, "meat"), dish("Mutton keema with spinach and roti", "🥩", 430, 30, "meat"), dish("Grilled chicken with sautéed spinach", "🍗", 330, 35, "meat"), dish("Fish curry with steamed rice", "🐟", 380, 27, "fish"),
    ],
    dinner: [
      dish("Light palak paneer with roti", "🧀", 330, 17, "dairy"), dish("Curd rice with roasted beetroot", "🍚", 270, 9, "dairy"), dish("Moong khichdi with curd", "🍚", 300, 12, "dairy"),
      dish("Egg bhurji with roti and salad", "🍳", 300, 16, "egg"), dish("Egg drop vegetable soup", "🥣", 180, 11, "egg"), dish("Light egg curry with roti", "🥚", 320, 17, "egg"),
      dish("Chicken soup with vegetables", "🍲", 220, 24, "meat"), dish("Light chicken stew with veggies", "🍲", 280, 27, "meat"), dish("Fish curry with a small portion of rice", "🐟", 350, 27, "fish"), dish("Mutton soup with vegetables", "🍲", 240, 22, "meat"),
    ],
  },
  follicular: {
    breakfast: [
      dish("Greek yogurt with sprouts & seeds", "🥣", 230, 16, "dairy"), dish("Paneer sandwich with veggies", "🥪", 310, 17, "dairy"), dish("Paneer-stuffed besan chilla", "🥞", 280, 16, "dairy"),
      dish("Veggie omelette with multigrain toast", "🍳", 290, 17, "egg"), dish("Egg & avocado toast", "🥑", 310, 14, "egg"), dish("Boiled eggs with sprouts salad", "🥚", 250, 17, "egg"),
      dish("Chicken tikka sandwich", "🥪", 340, 26, "meat"), dish("Chicken & veggie wrap", "🌯", 350, 25, "meat"), dish("Chicken salad toast", "🍞", 300, 23, "meat"),
    ],
    lunch: [
      dish("Paneer & quinoa bowl", "🧀", 360, 19, "dairy"), dish("Curd rice with cucumber & carrot", "🍚", 280, 9, "dairy"), dish("Paneer stir-fry with brown rice", "🍛", 380, 20, "dairy"),
      dish("Egg salad bowl with quinoa", "🥗", 330, 18, "egg"), dish("Egg fried rice with sprouts", "🍚", 350, 15, "egg"), dish("Egg & veggie wrap", "🌯", 340, 17, "egg"),
      dish("Grilled chicken with quinoa", "🍗", 380, 38, "meat"), dish("Chicken stir-fry with brown rice", "🍗", 400, 33, "meat"), dish("Lemon-herb fish with veggies", "🐟", 330, 30, "fish"), dish("Chicken tikka salad", "🍗", 300, 32, "meat"),
    ],
    dinner: [
      dish("Paneer bhurji with roti", "🧀", 330, 18, "dairy"), dish("Curd & vegetable pulao", "🍛", 300, 9, "dairy"), dish("Paneer & capsicum stir-fry", "🫑", 290, 17, "dairy"),
      dish("Veg omelette with sautéed greens", "🍳", 280, 16, "egg"), dish("Egg curry with roti", "🥚", 350, 17, "egg"), dish("Egg bhurji with quinoa", "🍳", 320, 17, "egg"),
      dish("Grilled chicken with sautéed broccoli", "🍗", 330, 36, "meat"), dish("Fish tikka with salad", "🐟", 290, 29, "fish"), dish("Chicken soup with greens", "🍲", 240, 26, "meat"), dish("Baked fish with lemon & veggies", "🐟", 310, 30, "fish"),
    ],
  },
  ovulation: {
    breakfast: [
      dish("Berry yogurt bowl with nuts", "🍓", 260, 12, "dairy"), dish("Paneer & cucumber sandwich", "🥪", 280, 15, "dairy"), dish("Fruit & curd bowl with chia", "🍨", 240, 10, "dairy"),
      dish("Egg-white veggie omelette", "🍳", 220, 18, "egg"), dish("Egg & spinach wrap", "🌯", 300, 16, "egg"), dish("Boiled egg & berry plate with toast", "🥚", 280, 14, "egg"),
      dish("Chicken & avocado toast", "🥑", 340, 25, "meat"), dish("Chicken salad wrap", "🌯", 340, 26, "meat"), dish("Smoked chicken sandwich", "🥪", 320, 24, "meat"),
    ],
    lunch: [
      dish("Paneer & cucumber salad bowl", "🥗", 300, 17, "dairy"), dish("Paneer tikka with mint salad", "🧀", 310, 19, "dairy"), dish("Cottage cheese & quinoa salad", "🥗", 330, 18, "dairy"),
      dish("Egg & quinoa salad", "🥗", 320, 17, "egg"), dish("Egg & cucumber sandwich", "🥪", 300, 14, "egg"), dish("Egg fried rice with greens", "🍳", 350, 15, "egg"),
      dish("Lemon chicken with quinoa", "🍗", 370, 36, "meat"), dish("Grilled prawns with greens", "🍤", 280, 28, "fish"), dish("Fish & cucumber salad bowl", "🐟", 300, 27, "fish"), dish("Chicken lettuce wraps", "🥬", 300, 30, "meat"),
    ],
    dinner: [
      dish("Paneer & vegetable skewers", "🍢", 300, 18, "dairy"), dish("Khichdi with cucumber raita", "🍚", 300, 10, "dairy"), dish("Cottage cheese stuffed peppers", "🫑", 290, 17, "dairy"),
      dish("Egg & vegetable stir-fry", "🍳", 290, 16, "egg"), dish("Zucchini omelette with salad", "🍳", 260, 15, "egg"), dish("Egg drop veggie soup", "🍲", 200, 12, "egg"),
      dish("Grilled chicken with steamed greens", "🍗", 310, 35, "meat"), dish("Prawn stir-fry with vegetables", "🍤", 280, 26, "fish"), dish("Fish tikka with mint salad", "🐟", 290, 29, "fish"), dish("Chicken & vegetable skewers", "🍢", 320, 32, "meat"),
    ],
  },
  luteal: {
    breakfast: [
      dish("Warm milk oats with banana & walnuts", "🥛", 300, 11, "dairy"), dish("Paneer paratha with curd", "🫓", 340, 15, "dairy"), dish("Banana & oats yogurt smoothie", "🍌", 280, 10, "dairy"),
      dish("Egg & sweet potato hash", "🍠", 320, 14, "egg"), dish("Veggie omelette with multigrain toast", "🍳", 290, 16, "egg"), dish("Boiled eggs with peanut-butter toast", "🥚", 310, 17, "egg"),
      dish("Chicken & sweet potato hash", "🍠", 340, 24, "meat"), dish("Chicken keema toast", "🍞", 320, 22, "meat"), dish("Chicken sandwich with avocado", "🥪", 350, 24, "meat"),
    ],
    lunch: [
      dish("Paneer & sweet potato bowl", "🍠", 350, 18, "dairy"), dish("Dahi rice with roasted pumpkin", "🍚", 310, 9, "dairy"), dish("Paneer curry with brown rice", "🍛", 380, 19, "dairy"),
      dish("Egg & sweet potato bowl", "🍠", 350, 16, "egg"), dish("Egg masala with roti", "🥚", 340, 16, "egg"), dish("Egg fried brown rice", "🍳", 360, 15, "egg"),
      dish("Chicken & pumpkin stew", "🍗", 360, 30, "meat"), dish("Grilled chicken with roasted sweet potato", "🍗", 380, 34, "meat"), dish("Fish curry with brown rice", "🐟", 390, 27, "fish"), dish("Mutton curry with roti (small portion)", "🥩", 420, 28, "meat"),
    ],
    dinner: [
      dish("Paneer & spinach curry with roti", "🧀", 340, 18, "dairy"), dish("Dahi kadhi with brown rice", "🍚", 320, 9, "dairy"), dish("Light paneer tikka masala with roti", "🧀", 350, 19, "dairy"),
      dish("Egg curry with roti", "🥚", 340, 17, "egg"), dish("Egg & vegetable fried rice", "🍳", 350, 14, "egg"), dish("Egg drop soup with toast", "🍲", 240, 13, "egg"),
      dish("Chicken stew with vegetables", "🍲", 320, 30, "meat"), dish("Grilled fish with mashed sweet potato", "🐟", 340, 29, "fish"), dish("Chicken soup with whole grain toast", "🍲", 280, 26, "meat"), dish("Mutton soup with veggies", "🍲", 260, 22, "meat"),
    ],
  },
};

const DIET_NOTE = {
  "No preference": "A mix of vegetarian, egg and non-vegetarian dishes.",
  Vegetarian: "Dairy-led: paneer, curd and ghee dishes; no egg, meat or fish.",
  Eggetarian: "Egg-led: egg dishes with vegetarian options; no meat or fish.",
  Vegan: "Plant-only: no dairy, egg, meat, fish or honey.",
  "Non-vegetarian": "Chicken, fish, mutton and egg dishes, balanced with vegetables.",
};
const YOGA_CALM = { name: "Alternate-Nostril Breathing", emoji: "🌬️", benefit: "Calms the nervous system when stress is high", duration: "3-5 min", howTo: "Sit tall, close the right nostril and inhale left, then switch and exhale right; repeat slowly." };

// A different menu for each diet (see the comment above DIET_EXTRA).
function dishesForDiet(phaseKey, meal, diet) {
  const pool = [...FALLBACK_DATA[phaseKey][meal], ...DIET_EXTRA[phaseKey][meal]];
  const by = { plant: [], dairy: [], egg: [], nonveg: [] };
  pool.forEach((it) => by[it.nonveg ? "nonveg" : it.egg ? "egg" : it.dairy ? "dairy" : "plant"].push(it));
  switch (diet) {
    case "Vegan": return by.plant;
    case "Vegetarian": return [...by.dairy.slice(0, 4), ...by.plant.slice(0, 3)];
    case "Eggetarian": return [...by.egg.slice(0, 4), ...by.dairy.slice(0, 1), ...by.plant.slice(0, 2)];
    case "Non-vegetarian": return [...by.nonveg.slice(0, 5), ...by.egg.slice(0, 2), ...by.plant.slice(0, 1)];
    default: { // No preference: a mix of everything
      const mix = [];
      for (let i = 1; i < 8 && mix.length < 8; i++) [by.nonveg, by.dairy, by.egg, by.plant].forEach((g) => { if (g[i]) mix.push(g[i]); });
      return mix.slice(0, 8);
    }
  }
}
// Scales the phase's step range by activity level (rounded to 500).
function stepsForActivity(base, level) {
  const m = /([\d,]+)–([\d,]+)/.exec(base || "");
  if (!m) return base;
  const f = level === "Sedentary" ? 0.75 : level === "Very active" ? 1.25 : 1;
  const r = (n) => Math.round((parseInt(n.replace(/,/g, ""), 10) * f) / 500) * 500;
  return base.replace(m[0], `${r(m[1]).toLocaleString("en-US")}–${r(m[2]).toLocaleString("en-US")}`);
}
// Extra self-care tips that depend on what the user entered in the profile.
function personalCare(p) {
  const out = { physical: [], emotional: [], sleep: [] };
  if (p.sleepHours === "<5 hrs") out.sleep.push("You sleep under 5 hours — protect a fixed bedtime this week; short sleep can make cramps and mood swings feel worse.");
  else if (p.sleepHours === "5–7 hrs") out.sleep.push("Try to add 30–45 minutes of sleep this week with a fixed wind-down routine.");
  if (p.stressLevel === "High") out.emotional.push("Stress is high — try 5 minutes of slow breathing (inhale 4, exhale 6) twice a day.");
  else if (p.stressLevel === "Moderate") out.emotional.push("A short daily walk or a few lines of journaling can stop moderate stress from building up.");
  if (p.activityLevel === "Sedentary") out.physical.push("Start small: a 10-minute walk after meals counts and can ease cramps and bloating.");
  if (p.healthIssues && p.healthIssues.length) out.physical.push(`You noted ${p.healthIssues.join(", ")} — these tips are general, so check food and exercise changes with your doctor.`);
  return out;
}
// Built-in (offline) content for a phase, shaped by the saved profile.
function buildFallback(phaseKey, profile) {
  const base = FALLBACK_DATA[phaseKey];
  const care = personalCare(profile);
  let move = base.move;
  if (profile.activityLevel === "Sedentary") move += " You are mostly sedentary, so stay at the shorter end of each hold.";
  if (profile.activityLevel === "Very active") move += " You are very active, so you can add an extra round or hold poses at the longer end.";
  return {
    ...base,
    breakfast: dishesForDiet(phaseKey, "breakfast", profile.dietaryPreference),
    lunch: dishesForDiet(phaseKey, "lunch", profile.dietaryPreference),
    dinner: dishesForDiet(phaseKey, "dinner", profile.dietaryPreference),
    dailySteps: stepsForActivity(base.dailySteps, profile.activityLevel),
    move,
    yoga: profile.stressLevel === "High" ? [...base.yoga, YOGA_CALM] : base.yoga,
    selfCare: {
      physical: [...care.physical, ...base.selfCare.physical],
      emotional: [...care.emotional, ...base.selfCare.emotional],
      sleep: [...care.sleep, ...base.selfCare.sleep],
    },
  };
}

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const toISO = (d) => {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};
const parseISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const daysBetween = (a, b) => Math.round((parseISO(toISO(b)) - parseISO(toISO(a))) / 86400000);
const todayISO = () => toISO(new Date());
const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};
const fmtDate = (iso) => parseISO(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const monthKey = (iso) => iso.slice(0, 7);
const monthLabel = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
};
function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return { text: "Good morning", emoji: "☀️" };
  if (h < 17) return { text: "Good afternoon", emoji: "🌤️" };
  if (h < 21) return { text: "Good evening", emoji: "🌆" };
  return { text: "Good night", emoji: "🌙" };
}

// Standard-formula nutrition estimate from the profile. Returns null if any
// required input (age/weight/height) is missing — the UI then prompts to
// complete the profile instead of guessing. Deliberately conservative:
// - Healthy weight is a RANGE (BMI 18.5–24.9), never a single "ideal number."
// - Calorie adjustment is capped at a gentle ±350/day, with a 1,400 kcal
//   floor, so this can't suggest anything close to an unsafe crash diet.
// This is general educational math (Mifflin-St Jeor), not personalized
// medical or nutrition advice — the UI says so next to the numbers.
function computeNutrition(profile) {
  const w = parseFloat(profile.weight), h = parseFloat(profile.height), a = parseFloat(profile.age);
  if (!w || !h || !a) return null;
  const bmr = 10 * w + 6.25 * h - 5 * a - 161;
  const activityMultiplier = profile.activityLevel === "Sedentary" ? 1.2 : profile.activityLevel === "Very active" ? 1.55 : 1.375;
  const tdee = bmr * activityMultiplier;
  const heightM = h / 100;
  const healthyLow = Math.round(18.5 * heightM * heightM);
  const healthyHigh = Math.round(24.9 * heightM * heightM);
  let targetCalories, goal;
  if (w > healthyHigh + 1) { targetCalories = Math.max(Math.round((tdee - 350) / 10) * 10, 1400); goal = "a gentle calorie deficit"; }
  else if (w < healthyLow - 1) { targetCalories = Math.round((tdee + 300) / 10) * 10; goal = "a gentle calorie surplus"; }
  else { targetCalories = Math.round(tdee / 10) * 10; goal = "maintenance"; }
  const proteinPerKg = profile.activityLevel === "Very active" ? 1.3 : profile.activityLevel === "Sedentary" ? 0.8 : 1.0;
  const targetProtein = Math.round(w * proteinPerKg);
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), healthyLow, healthyHigh, targetCalories, targetProtein, goal };
}


/* ---------------- Stats / prediction ---------------- */
function computeStats(logs) {
  const sorted = [...logs].sort((a, b) => (a.start < b.start ? -1 : 1));
  const lengths = [];
  for (let i = 1; i < sorted.length; i++) lengths.push(daysBetween(sorted[i - 1].start, sorted[i].start));

  const periodLens = sorted.filter((l) => l.end).map((l) => daysBetween(l.start, l.end) + 1);
  const avgPeriodLength = periodLens.length ? Math.round(periodLens.reduce((a, b) => a + b, 0) / periodLens.length) : 5;

  let smoothedCycle = 28, confidence = "building", stdDev = 0, mean = 28;

  if (lengths.length >= 1) {
    mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    stdDev = Math.sqrt(lengths.reduce((s, l) => s + (l - mean) ** 2, 0) / lengths.length);
    const alpha = 0.4;
    smoothedCycle = lengths[0];
    for (let i = 1; i < lengths.length; i++) smoothedCycle = alpha * lengths[i] + (1 - alpha) * smoothedCycle;
    smoothedCycle = clamp(Math.round(smoothedCycle), 18, 45);
    confidence = lengths.length >= 4 ? "high" : lengths.length >= 2 ? "moderate" : "building";
  }

  const lastStartDate = sorted.length ? parseISO(sorted[sorted.length - 1].start) : null;
  const cycleDay = lastStartDate ? clamp(daysBetween(lastStartDate, new Date()) + 1, 1, 400) : null;

  const ovulationDay = smoothedCycle - 14;
  const fertileStart = clamp(ovulationDay - 5, 1, smoothedCycle);
  const fertileEnd = clamp(ovulationDay + 1, 1, smoothedCycle);

  let phase = null, overdueDays = 0;
  if (cycleDay !== null) {
    if (cycleDay <= avgPeriodLength) phase = "menstrual";
    else if (cycleDay < fertileStart) phase = "follicular";
    else if (cycleDay <= fertileEnd) phase = "ovulation";
    else if (cycleDay <= smoothedCycle) phase = "luteal";
    else { phase = "menstrual"; overdueDays = cycleDay - smoothedCycle; }
  }

  const nextPredictedStart = lastStartDate ? toISO(addDays(lastStartDate, smoothedCycle)) : null;

  return {
    lengths, avgPeriodLength, smoothedCycle, stdDev: Math.round(stdDev * 10) / 10, confidence,
    cycleDay, phase, overdueDays, ovulationDay, fertileStart, fertileEnd, nextPredictedStart,
    lastStart: lastStartDate ? toISO(lastStartDate) : null, cycleCount: sorted.length,
  };
}

function getForecast(stats, count = 4) {
  if (!stats.lastStart) return [];
  const out = [];
  let cursor = parseISO(stats.lastStart);
  for (let i = 1; i <= count; i++) {
    cursor = addDays(cursor, stats.smoothedCycle);
    const ovulation = addDays(cursor, -14);
    out.push({
      cycleNum: i,
      periodStart: toISO(cursor),
      ovulation: toISO(ovulation),
      fertileStart: toISO(addDays(ovulation, -5)),
      fertileEnd: toISO(addDays(ovulation, 1)),
      uncertainty: Math.round(stats.stdDev * Math.sqrt(i) * 10) / 10,
    });
  }
  return out;
}

// Shared by the wheel's static dot position AND the spin animation target —
// one function for both fixes the glitch where an overdue cycle sent the
// spin to the wrong angle relative to the dot's actual (clamped) position.
function markerAngleFor(cycleDay, cycleLen) {
  const day = clamp(cycleDay, 1, cycleLen);
  return (day / cycleLen) * 360 - 90;
}

function classifyDay(dayInCycle, cycleLen, periodLen) {
  const ovulationDay = cycleLen - 14;
  const fertileStart = clamp(ovulationDay - 5, 1, cycleLen);
  const fertileEnd = clamp(ovulationDay + 1, 1, cycleLen);
  if (dayInCycle <= periodLen) return "menstrual";
  if (dayInCycle < fertileStart) return "follicular";
  if (dayInCycle <= fertileEnd) return "ovulation";
  return "luteal";
}

// Phase for ANY calendar date, not just today. For a date between two
// logged periods we know the real cycle length, so predicted=false and the
// color is ground truth. For a date in the current (not-yet-closed) cycle —
// past or future — we only have the smoothed model, so predicted=true and
// the calendar shows that visually (dashed/faded) rather than presenting a
// guess as fact. Dates before the first logged period return null.
function phaseForDate(targetISO, sortedLogsAsc, stats) {
  if (!sortedLogsAsc.length) return null;
  const target = parseISO(targetISO);
  if (target < parseISO(sortedLogsAsc[0].start)) return null;

  let idx = -1;
  for (let i = 0; i < sortedLogsAsc.length; i++) {
    if (parseISO(sortedLogsAsc[i].start) <= target) idx = i; else break;
  }
  const anchor = parseISO(sortedLogsAsc[idx].start);

  if (idx + 1 < sortedLogsAsc.length) {
    const nextAnchor = parseISO(sortedLogsAsc[idx + 1].start);
    const cycleLen = daysBetween(anchor, nextAnchor);
    const dayInCycle = daysBetween(anchor, target) + 1;
    return { phase: classifyDay(dayInCycle, cycleLen, stats.avgPeriodLength), predicted: false };
  }

  const cycleLen = stats.smoothedCycle;
  const daysSince = daysBetween(anchor, target);
  const dayInCycle = (((daysSince % cycleLen) + cycleLen) % cycleLen) + 1;
  return { phase: classifyDay(dayInCycle, cycleLen, stats.avgPeriodLength), predicted: true };
}

/* ---------------- Mascot ---------------- */
function Mascot({ size = 96, wave = true }) {
  const petalAngles = [0, 60, 120, 180, 240, 300];
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <style>{`
        @keyframes bloomBlink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
        @keyframes bloomWave { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-22deg); } }
        @keyframes bloomFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        .bloom-eye { transform-origin: center; animation: bloomBlink 3.2s infinite; }
        .bloom-arm { transform-origin: 82px 68px; animation: bloomWave 1.6s ease-in-out infinite; }
        .bloom-mascot { transform-origin: center; animation: bloomFloat 3s ease-in-out infinite; }
      `}</style>
      <g className="bloom-mascot">
        {petalAngles.map((a) => (
          <ellipse key={a} cx="60" cy="34" rx="15" ry="22" fill="#FF6B9D" transform={`rotate(${a} 60 60)`} opacity="0.92" />
        ))}
        {wave && (
          <g className="bloom-arm">
            <line x1="82" y1="68" x2="102" y2="46" stroke="#FF9770" strokeWidth="7" strokeLinecap="round" />
          </g>
        )}
        <line x1="38" y1="68" x2="18" y2="80" stroke="#FF9770" strokeWidth="7" strokeLinecap="round" />
        <circle cx="60" cy="60" r="30" fill="#FFF9F5" />
        <circle cx="60" cy="60" r="30" fill="none" stroke="#FFD9E4" strokeWidth="2" />
        <ellipse className="bloom-eye" cx="50" cy="58" rx="3.5" ry="5" fill="#3D1F3D" />
        <ellipse className="bloom-eye" cx="70" cy="58" rx="3.5" ry="5" fill="#3D1F3D" />
        <ellipse cx="46" cy="68" rx="5" ry="3" fill="#FF9770" opacity="0.55" />
        <ellipse cx="74" cy="68" rx="5" ry="3" fill="#FF9770" opacity="0.55" />
        <path d="M 52 70 Q 60 78 68 70" stroke="#3D1F3D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* ---------------- Wheel ---------------- */
function BloomWheel({ stats, rotation, spinning }) {
  const size = 220, cx = size / 2, cy = size / 2, r = 88;
  const cycleLen = stats.smoothedCycle || 28;

  const segments = [
    { key: "menstrual", from: 0, to: stats.avgPeriodLength },
    { key: "follicular", from: stats.avgPeriodLength, to: stats.fertileStart },
    { key: "ovulation", from: stats.fertileStart, to: stats.fertileEnd },
    { key: "luteal", from: stats.fertileEnd, to: cycleLen },
  ].filter((s) => s.to > s.from);

  const angleFor = (day) => (day / cycleLen) * 360 - 90;
  const point = (day, radius) => {
    const a = (angleFor(day) * Math.PI) / 180;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  };
  const arcPath = (from, to, radius) => {
    const [x1, y1] = point(from, radius);
    const [x2, y2] = point(to, radius);
    const large = to - from > cycleLen / 2 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
  };

  const markerDay = stats.cycleDay ? clamp(stats.cycleDay, 1, cycleLen) : 1;
  const [mx, my] = point(markerDay, r);

  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <div style={{ position: "absolute", top: -6, left: "50%", transform: "translateX(-50%)", zIndex: 2, fontSize: 22 }}>🔻</div>
      <div style={{ width: size, height: size, transform: `rotate(${rotation}deg)`, transition: spinning ? "transform 2.4s cubic-bezier(0.16, 1, 0.3, 1)" : "none" }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((s) => (
            <path key={s.key} d={arcPath(s.from, s.to, r)} fill={PHASES[s.key].color} opacity={0.88} stroke="#FFF9F5" strokeWidth="2" />
          ))}
          <circle cx={cx} cy={cy} r={44} fill="#FFF9F5" />
          {stats.cycleDay && <circle cx={mx} cy={my} r={7} fill="#3D1F3D" stroke="#FFF9F5" strokeWidth={2.5} />}
        </svg>
      </div>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
        <div style={{ fontFamily: "'Fredoka', sans-serif", fontSize: 26, fontWeight: 700, color: "#3D1F3D" }}>{stats.cycleDay ?? "–"}</div>
        <div style={{ fontSize: 11, color: "#7A5C7A" }}>cycle day</div>
      </div>
    </div>
  );
}

function Chip({ item, tone }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 999,
      fontSize: 12.5, fontWeight: 700, background: tone === "limit" ? "#FDEDEA" : "#EFFBF3",
      color: tone === "limit" ? "#C6522F" : "#2C9A5B", margin: "0 6px 6px 0",
    }}>
      <span>{item.emoji || "🍽️"}</span> {item.name}
    </span>
  );
}

function MealCard({ label, icon, items, index, onRefresh }) {
  const item = items && items.length ? items[index % items.length] : null;
  if (!item) return <div style={styles.mealCard}><div style={styles.mealLabel}>{icon} {label}</div><div style={styles.tipText}>No options match this diet yet.</div></div>;
  return (
    <div style={styles.mealCard}>
      <div style={styles.mealHeader}>
        <span style={styles.mealLabel}>{icon} {label}</span>
        <button style={styles.refreshBtn} onClick={onRefresh} title="Show another option">🔄</button>
      </div>
      <div style={styles.mealItem}><span style={{ fontSize: 20 }}>{item.emoji}</span> {item.name}</div>
      {(item.kcal || item.protein) && (
        <div style={styles.mealMacros}>
          {item.kcal ? <span>~{item.kcal} kcal</span> : null}
          {item.kcal && item.protein ? <span> · </span> : null}
          {item.protein ? <span>{item.protein}g protein</span> : null}
        </div>
      )}
      <div style={styles.mealDots}>
        {items.map((_, i) => <span key={i} style={{ ...styles.mealDot, background: i === index % items.length ? "#FF6B9D" : "#F0D8E0" }} />)}
      </div>
    </div>
  );
}

function ChipGroup({ options, value, onChange }) {
  return (
    <div style={{ marginBottom: 10 }}>
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} style={{ ...styles.issueChip, ...(value === o ? styles.issueChipActive : {}) }}>{o}</button>
      ))}
    </div>
  );
}

function PhaseContextLine({ phase, stats }) {
  if (!phase) return null;
  return (
    <div style={styles.phaseContextLine}>
      {phase.emoji} {phase.name} phase · day {stats.cycleDay}{stats.overdueDays > 0 ? ` · ${stats.overdueDays}d late` : ""}
    </div>
  );
}

function MiniCalendar({ sortedLogsAsc, stats }) {
  const now = new Date();
  const [calMonth, setCalMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const monthStart = new Date(calMonth.y, calMonth.m, 1);
  const daysInMonth = new Date(calMonth.y, calMonth.m + 1, 0).getDate();
  const startWeekday = monthStart.getDay();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const monthLabel = monthStart.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const todayStr = todayISO();

  const goPrev = () => setCalMonth((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const goNext = () => setCalMonth((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));

  return (
    <div style={styles.card}>
      <div style={styles.calHeader}>
        <button style={styles.calNavBtn} onClick={goPrev} aria-label="Previous month">‹</button>
        <span style={styles.calMonthLabel}>{monthLabel}</span>
        <button style={styles.calNavBtn} onClick={goNext} aria-label="Next month">›</button>
      </div>
      <div style={styles.calWeekRow}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} style={styles.calWeekday}>{d}</span>)}
      </div>
      <div style={styles.calGrid}>
        {cells.map((d, i) => {
          if (d === null) return <div key={i} />;
          const iso = `${calMonth.y}-${String(calMonth.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const result = phaseForDate(iso, sortedLogsAsc, stats);
          const isToday = iso === todayStr;
          const isLogStart = sortedLogsAsc.some((l) => l.start === iso);
          const phaseInfo = result ? PHASES[result.phase] : null;
          return (
            <div key={i} style={{
              ...styles.calCell,
              background: phaseInfo ? phaseInfo.soft : "#F7F2EF",
              opacity: result && result.predicted ? 0.6 : 1,
              border: isToday ? "2px solid #3D1F3D" : (result && result.predicted ? `1px dashed ${phaseInfo.color}` : "1px solid transparent"),
            }}>
              <span style={styles.calDayNum}>{d}</span>
              {isLogStart ? <span style={{ fontSize: 9 }}>🌸</span> : phaseInfo ? <span style={{ ...styles.calPhaseDot, background: phaseInfo.color }} /> : null}
            </div>
          );
        })}
      </div>
      <div style={styles.legendRow}>
        {Object.values(PHASES).map((p) => (
          <div key={p.name} style={styles.legendItem}><span style={{ ...styles.legendDot, background: p.color }} /> {p.name}</div>
        ))}
      </div>
      <div style={styles.caveatText}>Solid = from your logged history · dashed = predicted · 🌸 = logged start</div>
    </div>
  );
}

// Shared by the onboarding step and the regular 👤 profile modal, so the
// (fairly long) field list only has to exist in one place.
function ProfileFields({ draft, setDraft, onToggleHealth }) {
  return (
    <>
      <label style={styles.formLabel}>Name
        <input type="text" value={draft.name} placeholder="What should Bloom call you?" onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={styles.input} />
      </label>
      <label style={styles.formLabel}>Email (optional)
        <input type="email" value={draft.email || ""} placeholder="you@example.com" onChange={(e) => setDraft({ ...draft, email: e.target.value })} style={styles.input} />
      </label>
      <label style={styles.formLabel}>Phone (optional)
        <input type="tel" value={draft.phone || ""} placeholder="Phone number" onChange={(e) => setDraft({ ...draft, phone: e.target.value })} style={styles.input} />
      </label>
      <div style={{ display: "flex", gap: 10 }}>
        <label style={{ ...styles.formLabel, flex: 1 }}>Age
          <input type="number" min="0" value={draft.age} onChange={(e) => setDraft({ ...draft, age: e.target.value })} style={styles.input} />
        </label>
        <label style={{ ...styles.formLabel, flex: 1 }}>Weight (kg)
          <input type="number" min="0" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: e.target.value })} style={styles.input} />
        </label>
        <label style={{ ...styles.formLabel, flex: 1 }}>Height (cm)
          <input type="number" min="0" value={draft.height} onChange={(e) => setDraft({ ...draft, height: e.target.value })} style={styles.input} />
        </label>
      </div>
      <div style={styles.subLabel}>Any of these apply to you?</div>
      <div style={{ marginBottom: 10 }}>
        {HEALTH_OPTIONS.map((h) => (
          <button key={h} onClick={() => onToggleHealth(h)} style={{ ...styles.issueChip, ...(draft.healthIssues.includes(h) ? styles.issueChipActive : {}) }}>{h}</button>
        ))}
      </div>
      <div style={styles.subLabel}>Typical sleep</div>
      <ChipGroup options={SLEEP_OPTIONS} value={draft.sleepHours} onChange={(v) => setDraft({ ...draft, sleepHours: v })} />
      <div style={styles.subLabel}>Stress level lately</div>
      <ChipGroup options={STRESS_OPTIONS} value={draft.stressLevel} onChange={(v) => setDraft({ ...draft, stressLevel: v })} />
      <div style={styles.subLabel}>Activity level</div>
      <ChipGroup options={ACTIVITY_OPTIONS} value={draft.activityLevel} onChange={(v) => setDraft({ ...draft, activityLevel: v })} />
      <div style={styles.subLabel}>Dietary preference</div>
      <ChipGroup options={DIET_OPTIONS} value={draft.dietaryPreference} onChange={(v) => setDraft({ ...draft, dietaryPreference: v })} />
    </>
  );
}

const defaultProfile = { name: "", email: "", phone: "", age: "", weight: "", height: "", healthIssues: [], sleepHours: "", stressLevel: "", activityLevel: "", dietaryPreference: "" };

const GENTLE_PERIOD_YOGA = [
  { name: "Child's Pose", emoji: "🧘‍♀️", benefit: "Releases lower back & pelvic tension", duration: "1–2 min", howTo: "Kneel, sit back on your heels, fold forward with arms extended or resting on a cushion, and breathe slowly." },
  { name: "Reclined Butterfly", emoji: "🦋", benefit: "Eases cramping and gently opens the hips", duration: "3–5 min", howTo: "Lie back, bring the soles of your feet together, let knees relax outward, and support thighs with pillows." },
  { name: "Cat-Cow Pose", emoji: "🐈", benefit: "Gentle spinal movement for lower-back comfort", duration: "8–10 slow rounds", howTo: "On all fours, inhale and softly arch your back, then exhale and round your spine at an unhurried pace." },
  { name: "Supine Twist", emoji: "🌀", benefit: "Eases lower-back tightness and bloating", duration: "1 min / side", howTo: "Lie on your back, draw knees in and let both drop gently to one side with arms open wide." },
  { name: "Knee-to-Chest (Apanasana)", emoji: "🤗", benefit: "Soothing hug for crampy abdomens", duration: "1–2 min", howTo: "Lie flat, hug both knees softly toward your chest, and rock gently from side to side while breathing deeply." },
  { name: "Legs-Up-The-Wall", emoji: "🌙", benefit: "Calms the nervous system and rests tired legs", duration: "5–10 min", howTo: "Lie near a wall, rest your legs straight up against it, and let your arms relax palms-up beside you." },
];

const HYGIENE_GUIDES = [
  {
    icon: "🩹",
    title: "Sanitary Pads",
    summary: "Soft, absorbent strips that stick to the inside of your underwear to absorb menstrual flow outside the body.",
    points: [
      "How to use: Peel off the backing strip, press firmly onto clean underwear, and fold the wings underneath if your pad has them.",
      "When to change: Generally every 4–6 hours, or sooner if it feels damp, heavy, or uncomfortable.",
      "Disposal: Roll or wrap the used pad in its wrapper or toilet paper and place it in a dustbin — never flush pads down the toilet.",
    ],
  },
  {
    icon: "🎀",
    title: "Tampons",
    summary: "Small, soft absorbent cylinders worn inside the vagina to absorb menstrual blood.",
    points: [
      "Hand hygiene: Always wash your hands with soap and water before inserting and after removing a tampon.",
      "Safe use: Choose the lowest absorbency that matches your flow, insert gently following the package instructions, and remove carefully by pulling the string.",
      "When to change: Change every 4–8 hours — never leave a tampon in for more than 8 hours.",
      "TSS awareness: Leaving a tampon in too long raises the rare but serious risk of Toxic Shock Syndrome (TSS). Seek urgent medical care for sudden high fever, rash, vomiting, dizziness, fainting, or muscle aches.",
    ],
    alert: "Never wear a tampon longer than 8 hours.",
  },
  {
    icon: "🥤",
    title: "Menstrual Cups",
    summary: "Reusable, flexible medical-grade silicone or rubber cups worn inside the vagina to collect rather than absorb flow.",
    points: [
      "How to use: Wash your hands, fold the cup (C-fold or punch-down fold), and gently insert it so it opens with a light seal. To remove, pinch the base to break the seal before pulling out.",
      "Emptying interval: Depends on your flow and manufacturer instructions — generally every 4–12 hours.",
      "Cleaning & sterilising: Rinse and wash with clean water (and mild unscented soap if recommended by the brand) between empties. Sterilise between cycles by boiling or steaming according to the manufacturer's instructions.",
      "Storage: Let it dry completely and store it in its breathable cotton pouch between cycles — never in an airtight plastic bag.",
    ],
  },
  {
    icon: "🩲",
    title: "Period Panties (Period Underwear)",
    summary: "Washable underwear built with hidden absorbent, leak-resistant layers that feel like regular briefs.",
    points: [
      "How it works: Built-in moisture-wicking layers absorb flow and keep the surface feeling dry. They can be worn alone on lighter days or as backup with a cup or tampon.",
      "How to use: Wear like normal underwear and change according to your flow and the brand's wear-time guidance.",
      "Care & washing: Rinse in cool water after use if advised by the label, wash gently with mild detergent (skip fabric softener and bleach), and air-dry completely before reusing.",
    ],
  },
];

const GENERAL_HYGIENE_TIPS = [
  "Change menstrual products regularly according to your flow and package instructions.",
  "Wash your hands with soap and water before and after changing any menstrual product.",
  "Clean the external genital area gently with plain water — skip internal washing.",
  "Avoid scented intimate washes, sprays, and vaginal douching, which can irritate natural balance.",
  "Wear clean, breathable cotton underwear and change damp clothes promptly.",
  "Never leave any internal or external menstrual product in place longer than recommended.",
];

const CRAMP_MEDICINES = [
  {
    name: "Ibuprofen",
    type: "NSAID (Anti-inflammatory)",
    color: "#E63462",
    soft: "#FDE3EA",
    usedFor: "Commonly used to ease period cramps by lowering prostaglandins (the natural chemicals that trigger uterine contractions).",
    differences: "Targets both pain and inflammation; typically shorter-acting than naproxen.",
    precautions: "Can irritate the stomach lining or cause nausea. May not be suitable for people with stomach ulcers, kidney disease, certain heart conditions, asthma sensitive to NSAIDs, blood-thinner use, or certain stages of pregnancy.",
  },
  {
    name: "Naproxen",
    type: "NSAID (Longer-acting)",
    color: "#9B72CF",
    soft: "#F1E9FB",
    usedFor: "Also lowers prostaglandins and is commonly used for menstrual cramps and related aches.",
    differences: "Works similarly to ibuprofen, but its effects generally last longer per label interval.",
    precautions: "Shares similar stomach, kidney, heart, blood-thinner, and pregnancy precautions with ibuprofen. Usually recommended to check with a pharmacist before combining with other pain relievers.",
  },
  {
    name: "Paracetamol",
    type: "Pain reliever (Non-NSAID)",
    color: "#3EC9B0",
    soft: "#E1F7F3",
    usedFor: "Commonly used to help ease mild-to-moderate pain and discomfort, including cramps and headaches.",
    differences: "Does not reduce inflammation/prostaglandins the way NSAIDs do, and is generally gentler on the stomach.",
    precautions: "Taking too much can seriously harm the liver. Always watch out for hidden paracetamol inside cold/flu combination medicines and seek guidance if you have liver conditions.",
  },
];

// Additional diet categories. Every non-plant item carries dairy/egg/nonveg tags so
// Vegan filtering strictly excludes animal-derived foods. Nutrition values are approximate
// per-serving estimates and benefits describe general nutritional support (no cure claims).
const DIET_SNACKS = [
  { name: "Dark chocolate (70%+ cocoa)", emoji: "🍫", serving: "2 small squares (~20g)", kcal: 115, protein: 2, benefit: "Contains cocoa antioxidants and a small amount of magnesium and iron." },
  { name: "Roasted makhana (fox nuts)", emoji: "🍿", serving: "1 bowl (~30g)", kcal: 110, protein: 3, benefit: "Light, crunchy Indian snack that offers fibre and gentle energy." },
  { name: "Roasted chickpeas (chana)", emoji: "🫘", serving: "1 small bowl (~30g)", kcal: 120, protein: 6, benefit: "Affordable source of plant protein, fibre, and steady carbohydrates." },
  { name: "Hummus with carrot & cucumber sticks", emoji: "🥕", serving: "3 tbsp hummus + veggies", kcal: 150, protein: 5, benefit: "Combines chickpea protein, healthy fats, and crunchy hydration." },
  { name: "Mixed roasted seeds (sunflower, sesame, chia)", emoji: "🌻", serving: "2 tbsp (~20g)", kcal: 110, protein: 4, benefit: "Provides healthy fats, trace minerals, and extra fibre." },
  { name: "Peanut butter on whole-grain toast", emoji: "🥜", serving: "1 slice + 1 tbsp", kcal: 185, protein: 7, benefit: "Filling mix of complex carbs, plant protein, and healthy fats." },
  { name: "Moong sprouts chaat with lemon", emoji: "🌱", serving: "1 small bowl", kcal: 125, protein: 7, benefit: "Fresh, budget-friendly source of plant protein and vitamin C." },
  { name: "Boiled corn chaat with coriander & lime", emoji: "🌽", serving: "1 small bowl", kcal: 130, protein: 4, benefit: "Easy-to-digest snack offering fibre and light energy." },
  { name: "Curd bowl with roasted jeera & cucumber", emoji: "🥣", serving: "1 small bowl (~150g)", kcal: 110, protein: 6, dairy: true, benefit: "Source of calcium, protein, and gut-friendly cultures." },
  { name: "Boiled eggs with black pepper & tomato", emoji: "🥚", serving: "2 boiled eggs", kcal: 155, protein: 13, egg: true, benefit: "High-protein, convenient snack with vitamin B12 and choline." },
];

const DIET_FRUITS = [
  { name: "Bananas", emoji: "🍌", serving: "1 medium", kcal: 105, protein: 1, benefit: "Easy source of potassium, vitamin B6, and quick gentle energy." },
  { name: "Oranges", emoji: "🍊", serving: "1 medium", kcal: 62, protein: 1, benefit: "Rich in vitamin C (which helps iron absorption from plant foods) and water." },
  { name: "Papaya", emoji: "🧡", serving: "1 cup diced (~145g)", kcal: 60, protein: 1, benefit: "Light, hydrating fruit with vitamin C, folate, and digestive enzymes." },
  { name: "Watermelon", emoji: "🍉", serving: "1.5 cups cubed", kcal: 70, protein: 1, benefit: "Mostly water for gentle hydration, plus vitamin A and C." },
  { name: "Berries (strawberries or blueberries)", emoji: "🍓", serving: "1 cup (~140g)", kcal: 65, protein: 1, benefit: "Packed with antioxidants, vitamin C, and fibre." },
  { name: "Pomegranate", emoji: "❤️", serving: "1/2 cup arils", kcal: 72, protein: 1, benefit: "Naturally sweet source of antioxidants, potassium, and vitamin C." },
];

const DIET_NUTS = [
  { name: "Almonds", emoji: "🌰", serving: "10–12 almonds (~15g)", kcal: 88, protein: 3, benefit: "Contains vitamin E, magnesium, calcium, and healthy fats." },
  { name: "Walnuts", emoji: "🧠", serving: "5–6 halves (~15g)", kcal: 98, protein: 2, benefit: "Good plant source of omega-3 fatty acids and antioxidants." },
  { name: "Dates (khajoor)", emoji: "🌴", serving: "2 medium dates", kcal: 110, protein: 1, benefit: "Natural energy source offering fibre, potassium, and small amounts of iron." },
  { name: "Raisins (kishmish)", emoji: "🍇", serving: "2 tbsp (~25g)", kcal: 75, protein: 1, benefit: "Easy, affordable Indian staple with quick carbs and trace iron." },
  { name: "Cashews (kaju)", emoji: "🥜", serving: "8–10 cashews (~15g)", kcal: 85, protein: 3, benefit: "Source of healthy unsaturated fats, magnesium, and iron." },
  { name: "Pumpkin seeds", emoji: "🎃", serving: "2 tbsp (~20g)", kcal: 110, protein: 6, benefit: "Notable plant source of protein, iron, zinc, and magnesium." },
  { name: "Roasted flax seeds (alsi)", emoji: "✨", serving: "1 tbsp ground (~10g)", kcal: 55, protein: 2, benefit: "Contains soluble fibre and plant omega-3 fats." },
];

const DIET_DRINKS = [
  { name: "Warm water", emoji: "💧", serving: "1 glass", kcal: 0, protein: 0, benefit: "Simple hydration that often feels soothing on low-energy or crampy days." },
  { name: "Ginger tea (adrak chai, caffeine-free)", emoji: "🫖", serving: "1 cup", kcal: 10, protein: 0, benefit: "Warm, comforting herbal drink often enjoyed for nausea or mild discomfort." },
  { name: "Chamomile tea", emoji: "🌼", serving: "1 cup", kcal: 2, protein: 0, benefit: "Caffeine-free floral tea that supports a relaxing wind-down routine." },
  { name: "Warm plant-based milk (oat, almond, or soy)", emoji: "🥛", serving: "1 cup (~240ml)", kcal: 95, protein: 5, benefit: "Dairy-free soothing base; fortified soy or oat milk offers extra protein and calcium." },
  { name: "Hot chocolate (unsweetened cocoa + plant milk)", emoji: "☕", serving: "1 cup", kcal: 115, protein: 5, benefit: "Cozy treat combining cocoa polyphenols and comforting warmth without dairy." },
  { name: "Tender coconut water", emoji: "🥥", serving: "1 glass (~240ml)", kcal: 45, protein: 2, benefit: "Naturally light drink with electrolytes like potassium for hydration." },
  { name: "Warm jeera / ajwain water", emoji: "🍵", serving: "1 cup", kcal: 8, protein: 0, benefit: "Traditional Indian warm infusion often used for gentle digestive comfort." },
  { name: "Warm turmeric milk (haldi doodh)", emoji: "🥛", serving: "1 cup (~200ml)", kcal: 130, protein: 6, dairy: true, benefit: "Classic Indian bedtime drink providing calcium, protein, and comforting warmth." },
];

function filterByDiet(items, diet) {
  return items.filter((item) => {
    if (diet === "Vegan") return !item.nonveg && !item.egg && !item.dairy;
    if (diet === "Vegetarian") return !item.nonveg && !item.egg;
    if (diet === "Eggetarian") return !item.nonveg;
    return true;
  });
}

const PHASE_NUTRITION_NOTE = {
  menstrual: "Many people prefer warm, comforting, iron- and vitamin C–rich foods (like dal, leafy greens, citrus, dates, and roasted chana) alongside plenty of fluids.",
  follicular: "As energy rises, balanced meals with colourful fruits, whole grains, sprouts, and steady protein sources help fuel everyday activity.",
  ovulation: "Light, refreshing meals, hydrating fruits (watermelon, oranges, berries), seeds, and lean or plant proteins feel great for active days.",
  luteal: "Steady complex carbs, nuts, pumpkin seeds, dark chocolate, and calming caffeine-free drinks can help you feel nourished and satisfied.",
};

function DietFoodCard({ item }) {
  return (
    <div style={styles.foodInfoCard}>
      <div style={styles.foodInfoTop}>
        <div style={styles.foodInfoTitleRow}>
          <span style={{ fontSize: 20 }}>{item.emoji}</span>
          <div>
            <div style={styles.foodInfoName}>{item.name}</div>
            {item.serving && <div style={styles.foodInfoServing}>{item.serving}</div>}
          </div>
        </div>
        <div style={styles.foodMacroPill}>
          ~{item.kcal} kcal{item.protein > 0 ? ` · ${item.protein}g P` : ""}
        </div>
      </div>
      <div style={styles.foodInfoBenefit}>{item.benefit}</div>
    </div>
  );
}

function DietCategoryCard({ title, icon, items, index, onRefresh, pageSize = 2 }) {
  if (!items || items.length === 0) {
    return (
      <div style={styles.tipsCard}>
        <h3 style={{ ...styles.tipsTitle, margin: "0 0 8px" }}>{icon} {title}</h3>
        <div style={styles.tipText}>No options match this diet yet.</div>
      </div>
    );
  }
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = index % pageCount;
  const start = page * pageSize;
  const visibleItems = items.slice(start, start + pageSize);
  const rangeStart = start + 1;
  const rangeEnd = Math.min(start + visibleItems.length, items.length);

  return (
    <div style={styles.tipsCard}>
      <div style={styles.dietCardHeader}>
        <h3 style={{ ...styles.tipsTitle, margin: 0 }}>{icon} {title}</h3>
        {pageCount > 1 && (
          <button
            type="button"
            style={styles.refreshBtn}
            onClick={onRefresh}
            title="Show more options"
            aria-label={`Show more ${title}`}
          >
            🔄
          </button>
        )}
      </div>
      <div key={page} style={styles.foodInfoList} className="pop">
        {visibleItems.map((item) => <DietFoodCard key={item.name} item={item} />)}
      </div>
      {pageCount > 1 && (
        <div style={styles.dietCardFooter}>
          <div style={styles.mealDots}>
            {Array.from({ length: pageCount }).map((_, i) => (
              <span
                key={i}
                style={{ ...styles.mealDot, background: i === page ? "#FF6B9D" : "#F0D8E0" }}
              />
            ))}
          </div>
          <span style={styles.dietRangeText}>{rangeStart}–{rangeEnd} of {items.length}</span>
        </div>
      )}
    </div>
  );
}

const INITIAL_MEAL_INDEX = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0, fruits: 0, nuts: 0, drinks: 0 };

const CHECKIN_CATEGORIES = [
  { key: "mood", icon: "💛", label: "Mood", options: ["Calm", "Happy", "Energetic", "Mood Swings", "Sad", "Anxious", "Confused", "Depressed"] },
  { key: "symptoms", icon: "🫧", label: "Physical Symptoms", options: ["Cramps", "Tender Breasts", "Cravings", "Headache", "Backache", "Insomnia", "Fatigue", "Brain Fog"] },
  { key: "digestion", icon: "🌿", label: "Digestion", options: ["Nausea", "Bloating", "Constipation", "Diarrhoea"] },
  { key: "factors", icon: "🧭", label: "Other Factors", options: ["Travel", "Stress", "Alcohol", "Disease or Illness", "Injury"] },
];

export default function App() {
  const [logs, setLogs] = useState([]);
  const [authUser, setAuthUser] = useState(null);
  const [cloudError, setCloudError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [view, setView] = useState("dashboard");
  const [yogaTab, setYogaTab] = useState("yoga"); // 'yoga' | 'hygiene' | 'cramps'
  const [form, setForm] = useState({ start: todayISO(), end: "" });
  const [error, setError] = useState("");

  const [showIntro, setShowIntro] = useState(true);
  const [onboardStep, setOnboardStep] = useState("greet"); // 'greet' | 'profile'
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const spinTimeout = useRef(null);

  const [mealIndex, setMealIndex] = useState(INITIAL_MEAL_INDEX);
  const [dietCategory, setDietCategory] = useState("all"); // 'all' | 'meals' | 'snacks' | 'fruits' | 'nuts' | 'drinks'
  const [dietPhaseOverride, setDietPhaseOverride] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  };

  const [profile, setProfile] = useState(defaultProfile);
  const [showProfile, setShowProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState(defaultProfile);


  const [checkins, setCheckins] = useState([]);
  const [checkinMood, setCheckinMood] = useState([]);
  const [checkinSymptoms, setCheckinSymptoms] = useState([]);
  const [checkinDigestive, setCheckinDigestive] = useState([]);
  const [checkinFactors, setCheckinFactors] = useState([]);
  const [checkinDate, setCheckinDate] = useState(todayISO());
  const [editingCheckin, setEditingCheckin] = useState(false);
  const [clearMonth, setClearMonth] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: userResult, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        const user = userResult?.user || null;
        if (!active) return;
        setAuthUser(user);
        if (!user) {
          setCloudError("Please sign in to load your private Bloom data.");
          setLoaded(true);
          return;
        }

        const [periodResult, profileResult, checkinResult] = await Promise.all([
          supabase.from("period_logs").select("id,start_date,end_date").eq("user_id", user.id).order("start_date", { ascending: false }),
          supabase.from("profiles").select("id,name,age,weight,height,health_issues,sleep_hours,stress_level,activity_level,dietary_preference").eq("id", user.id).maybeSingle(),
          supabase.from("daily_checkins").select("id,checkin_date,mood,symptoms,digestion,factors").eq("user_id", user.id).order("checkin_date", { ascending: false }),
        ]);
        if (periodResult.error) throw periodResult.error;
        if (profileResult.error) throw profileResult.error;
        if (checkinResult.error) throw checkinResult.error;
        if (!active) return;
        setLogs((periodResult.data || []).map(row => ({ id: row.id, start: row.start_date, end: row.end_date || null })));
        const meta = user.user_metadata || {};
        if (profileResult.data) {
          const row = profileResult.data;
          const p = {
            ...defaultProfile,
            name: row.name || meta.full_name || "",
            email: user.email || "",
            phone: meta.phone || "",
            age: row.age || "",
            weight: row.weight || "",
            height: row.height || "",
            healthIssues: row.health_issues || [],
            sleepHours: row.sleep_hours || "",
            stressLevel: row.stress_level || "",
            activityLevel: row.activity_level || "",
            dietaryPreference: row.dietary_preference || "",
          };
          setProfile(p); setProfileDraft(p);
        } else {
          const p = {
            ...defaultProfile,
            name: meta.full_name || "",
            email: user.email || "",
            phone: meta.phone || "",
          };
          setProfile(p); setProfileDraft(p);
        }
        const loadedCheckins = (checkinResult.data || []).map(row => ({ id: row.id, date: row.checkin_date, mood: row.mood || [], symptoms: row.symptoms || [], digestion: row.digestion || [], factors: row.factors || [] }));
        setCheckins(loadedCheckins);
        const todayEntry = loadedCheckins.find((x) => x.date === todayISO());
        if (todayEntry) {
          setCheckinMood(todayEntry.mood);
          setCheckinSymptoms(todayEntry.symptoms);
          setCheckinDigestive(todayEntry.digestion);
          setCheckinFactors(todayEntry.factors);
        }
        setCloudError("");
      } catch (e) {
        console.error("Bloom cloud load failed:", e);
        if (active) setCloudError(e.message || "Could not load your Bloom data from Supabase.");
      } finally { if (active) setLoaded(true); }
    })();
    return () => { active = false; clearTimeout(spinTimeout.current); };
    // Load once for the authenticated account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback(async (next) => {
    if (!authUser) { setError("Please sign in before saving period dates."); return; }
    setLogs(next);
    try {
      const rows = next.map(l => ({ ...(typeof l.id === "string" ? { id: l.id } : {}), user_id: authUser.id, start_date: l.start, end_date: l.end || null }));
      const { data: savedRows, error: saveError } = await supabase.from("period_logs").upsert(rows, { onConflict: "id" }).select("id,start_date,end_date");
      if (saveError) throw saveError;
      if (savedRows) setLogs(savedRows.map(row => ({ id: row.id, start: row.start_date, end: row.end_date || null })));
      setCloudError("");
    } catch (e) { console.error(e); setError(`Could not save to your account: ${e.message}`); }
  }, [authUser]);

  const persistProfile = useCallback(async (p) => {
    if (!authUser) { setError("Please sign in before saving your profile."); return; }
    setProfile(p);
    try {
      const row = { id: authUser.id, name: p.name || null, age: p.age ? Number(p.age) : null, weight: p.weight ? Number(p.weight) : null, height: p.height ? Number(p.height) : null, health_issues: p.healthIssues || [], sleep_hours: p.sleepHours || null, stress_level: p.stressLevel || null, activity_level: p.activityLevel || null, dietary_preference: p.dietaryPreference || null, updated_at: new Date().toISOString() };
      const { error: saveError } = await supabase.from("profiles").upsert(row, { onConflict: "id" });
      if (saveError) throw saveError;
      if (typeof supabase.auth.updateUser === "function") {
        await supabase.auth.updateUser({
          data: { full_name: p.name || "", phone: p.phone || "" },
        });
      }
      setCloudError("");
    } catch (e) { console.error(e); setError(`Could not save profile: ${e.message}`); }
  }, [authUser]);

  const [checkinError, setCheckinError] = useState("");
  const saveCheckin = async () => {
    if (!authUser) { setCheckinError("Please sign in before saving a check-in."); return; }
    const totalSelected = checkinMood.length + checkinSymptoms.length + checkinDigestive.length + checkinFactors.length;
    if (totalSelected === 0) {
      setCheckinError("Please select at least one mood, symptom, digestion note, or factor before saving.");
      return;
    }
    const entry = { date: checkinDate, mood: checkinMood, symptoms: checkinSymptoms, digestion: checkinDigestive, factors: checkinFactors };
    try {
      const { data, error: saveError } = await supabase.from("daily_checkins").upsert({ user_id: authUser.id, checkin_date: entry.date, mood: entry.mood, symptoms: entry.symptoms, digestion: entry.digestion, factors: entry.factors, updated_at: new Date().toISOString() }, { onConflict: "user_id,checkin_date" }).select("id,checkin_date,mood,symptoms,digestion,factors").single();
      if (saveError) throw saveError;
      const saved = { id: data.id, date: data.checkin_date, mood: data.mood || [], symptoms: data.symptoms || [], digestion: data.digestion || [], factors: data.factors || [] };
      setCheckins(prev => [saved, ...prev.filter(x => x.date !== saved.date)].sort((a,b) => b.date.localeCompare(a.date)));
      setEditingCheckin(false);
      setCheckinError("");
      setCloudError("");
      showToast(`Check-in saved for ${fmtDate(saved.date)} 🌷`);
    } catch (e) { console.error(e); setCheckinError(`Could not save check-in: ${e.message}`); }
  };
  const loadCheckin = (date) => {
    setCheckinDate(date);
    setCheckinError("");
    const found = checkins.find(x => x.date === date);
    setCheckinMood(found?.mood || []); setCheckinSymptoms(found?.symptoms || []);
    setCheckinDigestive(found?.digestion || []); setCheckinFactors(found?.factors || []);
    setEditingCheckin(Boolean(found));
  };
  const deleteCheckin = async (date) => {
    if (!authUser) return;
    const { error: deleteError } = await supabase.from("daily_checkins").delete().eq("user_id", authUser.id).eq("checkin_date", date);
    if (deleteError) { setCheckinError(`Could not delete check-in: ${deleteError.message}`); return; }
    setCheckins(prev => prev.filter(x => x.date !== date));
    if (date === checkinDate) {
      setCheckinMood([]); setCheckinSymptoms([]); setCheckinDigestive([]); setCheckinFactors([]);
      setEditingCheckin(false);
    }
    showToast("Check-in deleted");
  };
  const clearLogsForMonth = async (monthStr) => {
    if (!authUser) return;
    const toRemove = logs.filter((l) => monthKey(l.start) === monthStr);
    if (!toRemove.length) return;
    try {
      await Promise.all(
        toRemove.map((l) => supabase.from("period_logs").delete().eq("user_id", authUser.id).eq("id", l.id))
      );
      setLogs((prev) => prev.filter((l) => monthKey(l.start) !== monthStr));
      setConfirmClear(false);
      setClearMonth("");
      showToast("Month cleared — predictions updated");
    } catch (e) {
      setError(`Could not clear month: ${e.message}`);
    }
  };
  const toggleChoice = (setter, values, value) => {
    setCheckinError("");
    setter(values.includes(value) ? values.filter(x => x !== value) : [...values, value]);
  };

  const stats = useMemo(() => computeStats(logs), [logs, refreshTick]);
  const forecast = useMemo(() => getForecast(stats), [stats]);
  const nutrition = useMemo(() => computeNutrition(profile), [profile]);

  // Keep the wheel's marker under the pointer whenever the data changes (new log, refresh, new day).
  useEffect(() => {
    if (revealed && stats.cycleDay) setRotation(4 * 360 + (-90 - markerAngleFor(stats.cycleDay, stats.smoothedCycle)));
  }, [revealed, stats.cycleDay, stats.smoothedCycle]);

  const addLog = () => {
    if (!form.start) return;
    if (form.end && form.end < form.start) { setError("End date can't be before start date."); return; }
    const next = [...logs, { start: form.start, end: form.end || null }];
    persist(next);
    showToast("Period logged — calendar, forecast and advice updated");
    setForm({ start: todayISO(), end: "" });
    setShowForm(false);
    setError("");
  };

  const deleteLog = async (id) => { if (!authUser) return; const { error: deleteError } = await supabase.from("period_logs").delete().eq("user_id", authUser.id).eq("id", id); if (deleteError) { setError(`Could not delete period entry: ${deleteError.message}`); return; } setLogs(prev => prev.filter(l => l.id !== id)); showToast("Entry removed — predictions updated"); };

  const doSpin = () => {
    if (!stats.cycleDay) return;
    setSpinning(true);
    setRevealed(false);
    const markerAngle = markerAngleFor(stats.cycleDay, stats.smoothedCycle);
    const target = 4 * 360 + (-90 - markerAngle);
    setRotation(target);
    spinTimeout.current = setTimeout(() => { setSpinning(false); setRevealed(true); }, 2450);
  };

  const toggleHealthIssue = (issue) => {
    setProfileDraft((p) => {
      const has = p.healthIssues.includes(issue);
      return { ...p, healthIssues: has ? p.healthIssues.filter((h) => h !== issue) : [...p.healthIssues, issue] };
    });
  };

  const hasProfileInfo = !!(profile.name || profile.weight || profile.height || profile.age);

  // Refreshes saved data and resets the meal carousel.
  const invalidateTips = () => {
    setMealIndex(INITIAL_MEAL_INDEX);
    setRefreshTick((t) => t + 1);
  };
  const refreshAll = async () => {
    if (!authUser) return;
    setRefreshing(true);
    try {
      const [periodResult, profileResult, checkinResult] = await Promise.all([
        supabase.from("period_logs").select("id,start_date,end_date").eq("user_id", authUser.id).order("start_date", { ascending: false }),
        supabase.from("profiles").select("id,name,age,weight,height,health_issues,sleep_hours,stress_level,activity_level,dietary_preference").eq("id", authUser.id).maybeSingle(),
        supabase.from("daily_checkins").select("id,checkin_date,mood,symptoms,digestion,factors").eq("user_id", authUser.id).order("checkin_date", { ascending: false }),
      ]);
      if (periodResult.error) throw periodResult.error;
      if (profileResult.error) throw profileResult.error;
      if (checkinResult.error) throw checkinResult.error;
      setLogs((periodResult.data || []).map(row => ({ id: row.id, start: row.start_date, end: row.end_date || null })));
      setCheckins((checkinResult.data || []).map(row => ({ id: row.id, date: row.checkin_date, mood: row.mood || [], symptoms: row.symptoms || [], digestion: row.digestion || [], factors: row.factors || [] })));
      if (profileResult.data) {
        const r = profileResult.data;
        const meta = authUser.user_metadata || {};
        const p = {
          ...defaultProfile,
          name: r.name || meta.full_name || "",
          email: authUser.email || "",
          phone: meta.phone || "",
          age: r.age || "",
          weight: r.weight || "",
          height: r.height || "",
          healthIssues: r.health_issues || [],
          sleepHours: r.sleep_hours || "",
          stressLevel: r.stress_level || "",
          activityLevel: r.activity_level || "",
          dietaryPreference: r.dietary_preference || "",
        };
        setProfile(p); setProfileDraft(p);
      }
      invalidateTips(); setCloudError(""); showToast("Your account data has been refreshed");
    } catch (e) { setError(`Refresh failed: ${e.message}`); }
    finally { setTimeout(() => setRefreshing(false), 500); }
  };

  const [editingProfileMode, setEditingProfileMode] = useState(false);
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error("Logout failed:", e);
    }
    setLogs([]);
    setCheckins([]);
    setProfile(defaultProfile);
    setProfileDraft(defaultProfile);
    setAuthUser(null);
    setShowProfile(false);
    setEditingProfileMode(false);
  };

  const finishOnboarding = () => {
    setView("dashboard");
    setShowIntro(false);
  };
  const openFromIntro = (targetView) => {
    setView(targetView);
    setShowIntro(false);
  };
  const goToWelcome = () => {
    setOnboardStep("greet");
    setShowIntro(true);
  };
  const continueOnboardingProfile = () => {
    persistProfile(profileDraft);
    invalidateTips();
    setShowIntro(false);
  };
  const skipOnboardingProfile = () => {
    persistProfile(profileDraft); // keep whatever they did fill in
    invalidateTips();
    setShowIntro(false);
  };

  const openProfileEditor = () => { setProfileDraft(profile); setEditingProfileMode(false); setShowProfile(true); };
  const saveProfileEditor = () => { persistProfile(profileDraft); invalidateTips(); showToast("Profile saved — diet, targets and advice updated"); setEditingProfileMode(false); setShowProfile(false); };

  const phase = stats.phase ? PHASES[stats.phase] : null;
  const activeDietPhaseKey = dietPhaseOverride || stats.phase || "menstrual";
  const activeDietPhase = PHASES[activeDietPhaseKey];
  const isDietPhaseEstimated = !dietPhaseOverride && Boolean(stats.phase);
  // All recommendations are built into the app; no external AI service is called.
  const fallbackData = stats.phase ? buildFallback(stats.phase, profile) : null;
  const data = fallbackData;
  const dietData = buildFallback(activeDietPhaseKey, profile);
  const dietKey = profile.dietaryPreference || "No preference";
  const snackOptions = filterByDiet(DIET_SNACKS, dietKey);
  const fruitOptions = filterByDiet(DIET_FRUITS, dietKey);
  const nutOptions = filterByDiet(DIET_NUTS, dietKey);
  const drinkOptions = filterByDiet(DIET_DRINKS, dietKey);
  const profileChips = [
    profile.activityLevel,
    profile.sleepHours ? `Sleep ${profile.sleepHours}` : "",
    profile.stressLevel ? `${profile.stressLevel} stress` : "",
    profile.healthIssues && profile.healthIssues.length ? `${profile.healthIssues.length} health note${profile.healthIssues.length > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  const sortedLogs = [...logs].sort((a, b) => (a.start < b.start ? 1 : -1));
  const sortedLogsAsc = [...sortedLogs].reverse();
  const hasLogs = logs.length > 0;
  const months = [...new Set(logs.map((l) => monthKey(l.start)))].sort().reverse();
  const greet = timeGreeting();

  return (
    <div style={styles.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;600;700&display=swap');
        * { box-sizing: border-box; }
        button { font-family: 'Nunito', sans-serif; cursor: pointer; }
        input[type="date"], input[type="number"], input[type="text"], select { font-family: 'Nunito', sans-serif; }
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.85) translateY(6px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes floatBlob { 0%,100% { transform: translate(0,0); } 50% { transform: translate(8px,-10px); } }
        .pop { animation: popIn 0.45s cubic-bezier(.2,.7,.3,1.2); }
        @keyframes refreshSpin { to { transform: rotate(360deg); } }
        .refresh-spin { animation: refreshSpin 0.9s linear; }

        @keyframes introFloatUp { 0% { transform: translateY(0) rotate(0deg); opacity: 0; } 10% { opacity: 0.85; } 85% { opacity: 0.6; } 100% { transform: translateY(-110vh) rotate(30deg); opacity: 0; } }
        .intro-petal { position: absolute; bottom: -40px; pointer-events: none; animation: introFloatUp linear infinite; }
        @keyframes introPop { 0% { transform: scale(0.3); opacity: 0; } 55% { transform: scale(1.15); opacity: 1; } 75% { transform: scale(0.93); } 100% { transform: scale(1); opacity: 1; } }
        .intro-mascot-pop { animation: introPop 0.85s cubic-bezier(.22,.9,.3,1.25); }
        @keyframes introRise { 0% { opacity: 0; transform: translateY(18px); } 100% { opacity: 1; transform: translateY(0); } }
        .intro-line { opacity: 0; animation: introRise 0.6s ease forwards; }
        @keyframes introBtnPulse { 0%, 100% { box-shadow: 0 4px 14px rgba(255,107,157,0.35); transform: scale(1); } 50% { box-shadow: 0 8px 26px rgba(255,107,157,0.55); transform: scale(1.04); } }
        .intro-btn { opacity: 0; animation: introRise 0.6s ease forwards 1.1s, introBtnPulse 2.2s ease-in-out infinite 1.9s; }
      `}</style>

      <div style={{ position: "fixed", top: -60, right: -60, width: 220, height: 220, borderRadius: "50%", background: "radial-gradient(circle,#FFD23F55,transparent 70%)", animation: "floatBlob 7s ease-in-out infinite", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: -50, left: -50, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle,#B892FF44,transparent 70%)", animation: "floatBlob 8s ease-in-out infinite reverse", zIndex: 0 }} />

      {cloudError && <div role="alert" style={{ ...styles.noteCard, margin: "12px auto", maxWidth: 900 }}>{cloudError}</div>}
      {loaded && (view === "learn" || view === "about" || view === "privacy") && (
        <div style={styles.backHomeBar}>
          <button
            type="button"
            style={styles.backHomeBtn}
            onClick={goToWelcome}
            aria-label="Back to Home"
          >
            ← Back to Home
          </button>
        </div>
      )}
      <header style={styles.headerWrap}>
        <div style={styles.headerTopRow}>
          <button
            type="button"
            style={styles.brandBtn}
            onClick={() => { setOnboardStep("greet"); setShowIntro(true); }}
            title="Back to welcome screen"
          >
            <Mascot size={34} wave={false} />
            <span style={styles.brandText}>Bloom</span>
          </button>
          <div style={styles.headerActions}>
            <button style={styles.profileBtn} onClick={refreshAll} aria-label="Refresh data" title="Refresh data">
              <span className={refreshing ? "refresh-spin" : ""} style={{ display: "inline-block" }}>🔄</span>
            </button>
            <button style={styles.profileBtn} onClick={openProfileEditor} aria-label="Your profile" title="Your profile">👤</button>
          </div>
        </div>
        <nav style={styles.navRow} aria-label="Main navigation">
          <button onClick={() => setView("dashboard")} style={{ ...styles.navBtn, ...(view === "dashboard" ? styles.navBtnActive : {}) }}>Today</button>
          <button onClick={() => setView("diet")} style={{ ...styles.navBtn, ...(view === "diet" ? styles.navBtnActive : {}) }}>Diet</button>
          <button onClick={() => setView("yoga")} style={{ ...styles.navBtn, ...(view === "yoga" || view === "care" ? styles.navBtnActive : {}) }}>Yoga & Self-Care</button>
          <button onClick={() => setView("history")} style={{ ...styles.navBtn, ...(view === "history" ? styles.navBtnActive : {}) }}>History</button>
          <button onClick={() => setView("checkin")} style={{ ...styles.navBtn, ...(view === "checkin" ? styles.navBtnActive : {}) }}>Check-in</button>
        </nav>
      </header>

      {!loaded ? (
        <div style={styles.loading}>Loading your data…</div>
      ) : view === "dashboard" ? (
        <main style={styles.main}>
          {!hasLogs ? (
            <div style={styles.emptyCard}>
              <Mascot size={90} />
              <h2 style={styles.emptyTitle}>Welcome to Bloom! 🌸</h2>
              <p style={styles.emptyText}>Log your first period and I'll start predicting your cycle and picking phase-by-phase tips just for you.</p>
              <button style={styles.primaryBtn} onClick={() => setShowForm(true)}>+ Log period</button>
            </div>
          ) : (
            <>
              <MiniCalendar sortedLogsAsc={sortedLogsAsc} stats={stats} />

              <div style={{ ...styles.card, textAlign: "center", position: "relative", zIndex: 1 }}>
                <BloomWheel stats={stats} rotation={rotation} spinning={spinning} />
                {!revealed && !spinning && (
                  <button style={{ ...styles.primaryBtn, marginTop: 14 }} onClick={doSpin}>🎡 Spin to see today's phase</button>
                )}
                {spinning && <div style={styles.spinningNote}>spinning…</div>}
                {revealed && phase && (
                  <div className="pop">
                    <div style={{ ...styles.phaseBadge, background: phase.soft, color: phase.color, marginTop: 10 }}>
                      {phase.emoji} {phase.name} phase{stats.overdueDays > 0 ? ` · ${stats.overdueDays}d late` : ""}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button style={styles.linkOutBtn} onClick={() => setView("diet")}>🍽️ See diet plan</button>
                      <button style={styles.linkOutBtn} onClick={() => { setYogaTab("yoga"); setView("yoga"); }}>🧘 Yoga & Self-Care</button>
                    </div>
                  </div>
                )}
                <div style={styles.legendRow}>
                  {Object.values(PHASES).map((p) => (
                    <div key={p.name} style={styles.legendItem}><span style={{ ...styles.legendDot, background: p.color }} /> {p.name}</div>
                  ))}
                </div>
              </div>

              <section style={styles.tipsCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                  <h3 style={{ ...styles.tipsTitle, margin: 0 }}>🌷 Daily Check-in</h3>
                  {checkins.some((x) => x.date === checkinDate) && (
                    <span style={styles.checkinDoneBadge}>✓ Completed for {fmtDate(checkinDate)}</span>
                  )}
                </div>
                <p style={{ ...styles.emptyText, marginBottom: 12 }}>Log how you feel today across mood, symptoms, digestion, and other factors.</p>
                <label style={styles.formLabel}>Date
                  <input type="date" value={checkinDate} max={todayISO()} onChange={(e) => loadCheckin(e.target.value)} style={styles.input} />
                </label>
                {CHECKIN_CATEGORIES.map((cat) => {
                  const stateMap = {
                    mood: [checkinMood, setCheckinMood],
                    symptoms: [checkinSymptoms, setCheckinSymptoms],
                    digestion: [checkinDigestive, setCheckinDigestive],
                    factors: [checkinFactors, setCheckinFactors],
                  };
                  const [values, setter] = stateMap[cat.key];
                  return (
                    <div key={cat.key} style={{ marginBottom: 12 }}>
                      <div style={styles.subLabel}>{cat.icon} {cat.label}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                        {cat.options.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => toggleChoice(setter, values, option)}
                            style={{ ...styles.issueChip, ...(values.includes(option) ? styles.issueChipActive : {}) }}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {checkinError && <div style={{ ...styles.errorText, marginTop: 4 }}>{checkinError}</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                  <button style={styles.primaryBtn} onClick={saveCheckin}>
                    {checkins.some((x) => x.date === checkinDate) ? "Update check-in" : "Save daily check-in"}
                  </button>
                  {checkins.some((x) => x.date === checkinDate) && (
                    <button style={styles.dangerBtn} onClick={() => deleteCheckin(checkinDate)}>Delete</button>
                  )}
                </div>
                <p style={{ ...styles.caveatText, marginTop: 8 }}>One entry per date — saving again updates that date's check-in.</p>
              </section>

              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <div style={styles.statLabel}>Next period</div>
                  <div style={styles.statValue}>{stats.nextPredictedStart ? fmtDate(stats.nextPredictedStart) : "–"}</div>
                </div>
                <div style={styles.statCard}>
                  <div style={styles.statLabel}>Avg cycle</div>
                  <div style={styles.statValue}>{stats.smoothedCycle}d {stats.stdDev > 0 && <span style={styles.statSub}>±{stats.stdDev}d</span>}</div>
                </div>
                <div style={styles.statCard}>
                  <div style={styles.statLabel}>Confidence</div>
                  <div style={styles.statValue}>{stats.confidence === "high" ? "High 🎯" : stats.confidence === "moderate" ? "Moderate 📈" : "Building 🌱"}</div>
                </div>
              </div>

              {stats.confidence === "building" && <div style={styles.noteCard}>Log a couple more cycles and predictions get noticeably sharper.</div>}
              {stats.stdDev > 7 && stats.confidence !== "building" && (
                <div style={styles.noteCard}>Your cycle length has varied by more than a week between cycles — worth mentioning to a doctor if that's new for you.</div>
              )}

              <div style={{ borderTop: "1px solid #FBEAF0", paddingTop: 4 }} />
              <h3 style={styles.sectionHeading}>📅 Forecast</h3>
              <p style={{ ...styles.emptyText, marginTop: -8 }}>
                Projected forward from your last logged period using your smoothed average cycle length. Uncertainty widens the further out we predict.
              </p>
              {forecast.map((f) => (
                <div key={f.cycleNum} style={styles.forecastCard}>
                  <div style={styles.forecastHeader}>
                    <span style={styles.forecastCycleLabel}>Cycle +{f.cycleNum}</span>
                    <span style={styles.forecastUncertainty}>±{f.uncertainty}d</span>
                  </div>
                  <div style={styles.forecastRow}><span>🌸 Period</span><strong>{fmtDate(f.periodStart)}</strong></div>
                  <div style={styles.forecastRow}><span>☀️ Ovulation (est.)</span><strong>{fmtDate(f.ovulation)}</strong></div>
                  <div style={styles.forecastRow}><span>🌿 Fertile window</span><strong>{fmtDate(f.fertileStart)} – {fmtDate(f.fertileEnd)}</strong></div>
                </div>
              ))}
              {stats.confidence === "building" && (
                <div style={styles.noteCard}>These early forecasts are rough — accuracy improves a lot after 3-4 logged cycles.</div>
              )}

              <button style={styles.primaryBtn} onClick={() => setShowForm(true)}>+ Log period</button>
            </>
          )}

          <footer style={styles.dashFooter} aria-label="Footer links">
            <button type="button" style={styles.footerLink} onClick={() => setView("terms")}>Terms & Conditions</button>
            <span style={styles.introNavDot}>·</span>
            <button type="button" style={styles.footerLink} onClick={() => setView("about")}>Contact Us</button>
          </footer>
        </main>
      ) : view === "diet" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 30 }}>🍽️</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Diet & Nourishment</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Simple, everyday food ideas tailored to your preference and selected cycle phase.</p>
          </div>

          <div style={styles.tipsCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <span style={{ ...styles.dietTag, marginBottom: 0 }}>Preference: {dietKey}</span>
              <button type="button" style={styles.inlineLinkBtn} onClick={openProfileEditor}>Change preference</button>
            </div>
            <div style={{ ...styles.dietNote, margin: "0 0 12px" }}>{DIET_NOTE[dietKey]}</div>

            <div style={styles.subLabel}>Browse cycle phase</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {Object.entries(PHASES).map(([k, p]) => {
                const active = activeDietPhaseKey === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { setDietPhaseOverride(k); setMealIndex(INITIAL_MEAL_INDEX); }}
                    style={{
                      ...styles.phaseSelectChip,
                      background: active ? p.color : p.soft,
                      color: active ? "#fff" : "#3D1F3D",
                    }}
                  >
                    {p.emoji} {p.name}
                  </button>
                );
              })}
            </div>
            <div style={styles.caveatText}>
              {isDietPhaseEstimated
                ? `Showing your estimated ${activeDietPhase.name.toLowerCase()} phase (cycle day ${stats.cycleDay}). Cycle phases are estimates based on your logs — not medically confirmed.`
                : `Browsing ${activeDietPhase.name.toLowerCase()} phase suggestions. You can switch phases anytime — predicted phases are estimates, not medically confirmed.`}
            </div>
            <p style={{ ...styles.tipText, fontSize: 12.5, marginTop: 8 }}>{PHASE_NUTRITION_NOTE[activeDietPhaseKey]}</p>
          </div>

          {nutrition ? (
            <div style={styles.tipsCard}>
              <div style={styles.subLabel}>Your reference numbers</div>
              <div style={styles.nutritionLine}>Healthy weight range for your height: <strong>{nutrition.healthyLow}–{nutrition.healthyHigh} kg</strong></div>
              <div style={styles.nutritionLine}>Estimated daily target: <strong>~{nutrition.targetCalories} kcal · {nutrition.targetProtein}g protein</strong> ({nutrition.goal})</div>
              <div style={styles.caveatText}>
                Based on standard formulas (Mifflin-St Jeor) from your profile — a general population estimate, not personalized medical or nutrition advice.
                {profile.healthIssues && profile.healthIssues.length > 0 ? ` With ${profile.healthIssues.join(", ")}, actual needs can differ — a doctor or dietitian can give a more accurate number.` : ""}
              </div>
            </div>
          ) : (
            <div style={styles.noteCard}>
              Add your age, weight & height in your profile to see a general calorie & protein reference.
              <button style={{ ...styles.linkOutBtn, marginTop: 10 }} onClick={openProfileEditor}>Complete profile</button>
            </div>
          )}

          <div style={styles.dietFilterRow} role="tablist" aria-label="Diet categories">
            {[
              ["all", "All"],
              ["meals", "Meals"],
              ["snacks", "Snacks"],
              ["fruits", "Fruits"],
              ["nuts", "Nuts & Seeds"],
              ["drinks", "Drinks"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={dietCategory === key}
                onClick={() => setDietCategory(key)}
                style={{ ...styles.dietFilterBtn, ...(dietCategory === key ? styles.dietFilterBtnActive : {}) }}
              >
                {label}
              </button>
            ))}
          </div>

          {(dietCategory === "all" || dietCategory === "meals") && (
            <div style={styles.tipsCard}>
              <h3 style={{ ...styles.tipsTitle, color: activeDietPhase.color }}>
                {activeDietPhase.emoji} Main meals ({activeDietPhase.name} phase)
              </h3>
              <div style={styles.mealGrid}>
                <MealCard label="Breakfast" icon="🌅" items={dietData.breakfast} index={mealIndex.breakfast}
                  onRefresh={() => setMealIndex((m) => ({ ...m, breakfast: m.breakfast + 1 }))} />
                <MealCard label="Lunch" icon="🌞" items={dietData.lunch} index={mealIndex.lunch}
                  onRefresh={() => setMealIndex((m) => ({ ...m, lunch: m.lunch + 1 }))} />
                <MealCard label="Dinner" icon="🌙" items={dietData.dinner} index={mealIndex.dinner}
                  onRefresh={() => setMealIndex((m) => ({ ...m, dinner: m.dinner + 1 }))} />
              </div>
              {dietData.avoid && dietData.avoid.length > 0 && (
                <>
                  <div style={styles.subLabel}>Go easy on</div>
                  <div>{dietData.avoid.map((f, i) => <Chip key={i} item={f} tone="limit" />)}</div>
                </>
              )}
            </div>
          )}

          {(dietCategory === "all" || dietCategory === "snacks") && (
            <DietCategoryCard
              title="Healthy Snacks"
              icon="🍿"
              items={snackOptions}
              index={mealIndex.snacks}
              onRefresh={() => setMealIndex((m) => ({ ...m, snacks: m.snacks + 1 }))}
            />
          )}

          {(dietCategory === "all" || dietCategory === "fruits") && (
            <DietCategoryCard
              title="Fruits"
              icon="🍓"
              items={fruitOptions}
              index={mealIndex.fruits}
              onRefresh={() => setMealIndex((m) => ({ ...m, fruits: m.fruits + 1 }))}
            />
          )}

          {(dietCategory === "all" || dietCategory === "nuts") && (
            <DietCategoryCard
              title="Dry Fruits, Nuts & Seeds"
              icon="🥜"
              items={nutOptions}
              index={mealIndex.nuts}
              onRefresh={() => setMealIndex((m) => ({ ...m, nuts: m.nuts + 1 }))}
            />
          )}

          {(dietCategory === "all" || dietCategory === "drinks") && (
            <DietCategoryCard
              title="Healthy Drinks"
              icon="🫖"
              items={drinkOptions}
              index={mealIndex.drinks}
              onRefresh={() => setMealIndex((m) => ({ ...m, drinks: m.drinks + 1 }))}
            />
          )}

          <div style={styles.noteCard}>
            Calories and protein are approximate per-serving estimates and vary by portion and recipe. Individual foods support general health and comfort — they do not cure cramps or regulate hormones.
          </div>
        </main>
      ) : view === "yoga" || view === "care" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 30 }}>🧘‍♀️</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Yoga & Self-Care</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Gentle movement, menstrual hygiene, and comfort education all in one calm place.</p>
          </div>

          <div style={styles.subTabRow} role="tablist" aria-label="Yoga and self-care sections">
            <button
              type="button"
              role="tab"
              aria-selected={yogaTab === "yoga"}
              onClick={() => setYogaTab("yoga")}
              style={{ ...styles.subTabBtn, ...(yogaTab === "yoga" ? styles.subTabBtnActive : {}) }}
            >
              🧘 Yoga
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={yogaTab === "hygiene"}
              onClick={() => setYogaTab("hygiene")}
              style={{ ...styles.subTabBtn, ...(yogaTab === "hygiene" ? styles.subTabBtnActive : {}) }}
            >
              🧼 Hygiene
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={yogaTab === "cramps"}
              onClick={() => setYogaTab("cramps")}
              style={{ ...styles.subTabBtn, ...(yogaTab === "cramps" ? styles.subTabBtnActive : {}) }}
            >
              💗 Cramps
            </button>
          </div>

          {yogaTab === "yoga" && (
            <>
              {hasLogs && data ? (
                <>
                  <PhaseContextLine phase={phase} stats={stats} />

                  {profileChips.length > 0 && (
                    <div style={styles.chipRow}>
                      <span>Based on your profile:</span>
                      {profileChips.map((x) => <span key={x} style={styles.profileChip}>{x}</span>)}
                    </div>
                  )}

                  {data.dailySteps && (
                    <div style={styles.stepsCard}>
                      <span style={{ fontSize: 22 }}>👣</span>
                      <div>
                        <div style={styles.stepsLabel}>Daily steps</div>
                        <div style={styles.stepsValue}>{data.dailySteps}</div>
                      </div>
                    </div>
                  )}

                  <div style={styles.tipsCard}>
                    <h3 style={{ ...styles.tipsTitle, color: phase.color }}>Yoga for your {phase.name.toLowerCase()} phase</h3>
                    <p style={{ ...styles.tipText, marginBottom: 12 }}>{data.move}</p>
                    <div style={styles.yogaGrid}>
                      {data.yoga.map((y, i) => (
                        <div key={i} style={styles.yogaCard}>
                          <div style={styles.yogaTop}>
                            <span style={{ fontSize: 22 }}>{y.emoji}</span>
                            <span style={styles.yogaDuration}>{y.duration}</span>
                          </div>
                          <div style={styles.yogaName}>{y.name}</div>
                          <div style={styles.yogaBenefit}>{y.benefit}</div>
                          <div style={styles.yogaHowTo}>{y.howTo}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={styles.tipsCard}>
                    <h3 style={{ ...styles.tipsTitle, color: phase.color }}>💛 Phase self-care</h3>
                    {[["Physical", "🌿", data.selfCare.physical], ["Emotional", "💭", data.selfCare.emotional], ["Sleep", "😴", data.selfCare.sleep]].map(([label, icon, tips]) => (
                      <div key={label} style={{ marginBottom: 12 }}>
                        <div style={styles.selfCareCategory}>{icon} {label}</div>
                        {tips.map((tip, i) => (
                          <div key={i} style={styles.selfCareRow}>
                            <span style={{ color: phase.color, fontWeight: 800 }}>•</span>
                            <span style={styles.tipText}>{tip}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div style={styles.noteCard}>
                  Log a period on the Today tab anytime to also unlock phase-specific yoga, daily step goals, and self-care reminders.
                </div>
              )}

              <div style={styles.tipsCard}>
                <h3 style={styles.tipsTitle}>🌸 Gentle stretches for period comfort</h3>
                <p style={{ ...styles.tipText, marginBottom: 12 }}>Slow, restorative poses you can try whenever your body wants gentle relief:</p>
                <div style={styles.yogaGrid}>
                  {GENTLE_PERIOD_YOGA.map((y) => (
                    <div key={y.name} style={styles.yogaCard}>
                      <div style={styles.yogaTop}>
                        <span style={{ fontSize: 22 }}>{y.emoji}</span>
                        <span style={styles.yogaDuration}>{y.duration}</span>
                      </div>
                      <div style={styles.yogaName}>{y.name}</div>
                      <div style={styles.yogaBenefit}>{y.benefit}</div>
                      <div style={styles.yogaHowTo}>{y.howTo}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={styles.noteCard}>
                Listen to your body — use cushions for comfort, breathe slowly, and stop immediately if any pose feels sharp or painful. Never push through pain.
              </div>
            </>
          )}

          {yogaTab === "hygiene" && (
            <>
              {HYGIENE_GUIDES.map((guide) => (
                <article key={guide.title} style={styles.tipsCard}>
                  <h3 style={styles.tipsTitle}>{guide.icon} {guide.title}</h3>
                  <p style={{ ...styles.tipText, marginBottom: 10 }}>{guide.summary}</p>
                  {guide.alert && (
                    <div style={{ ...styles.noteCard, background: "#FDEDEA", color: "#B83B32", marginBottom: 10, fontWeight: 700, fontSize: 12.5 }}>
                      ⚠️ {guide.alert}
                    </div>
                  )}
                  <div style={styles.bulletList}>
                    {guide.points.map((pt) => (
                      <div key={pt} style={styles.bulletItem}>
                        <span style={{ color: "#E63462", fontWeight: 800 }}>•</span>
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}

              <article style={styles.tipsCard}>
                <h3 style={styles.tipsTitle}>✨ General Hygiene Tips</h3>
                <div style={styles.bulletList}>
                  {GENERAL_HYGIENE_TIPS.map((tip) => (
                    <div key={tip} style={styles.bulletItem}>
                      <span style={{ color: "#2C9A5B", fontWeight: 800 }}>✓</span>
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>
              </article>
            </>
          )}

          {yogaTab === "cramps" && (
            <>
              <article style={styles.tipsCard}>
                <h3 style={styles.tipsTitle}>💭 Understanding Period Cramps</h3>
                <p style={{ ...styles.tipText, marginBottom: 10 }}>
                  Menstrual cramps happen when your uterus gently tightens to help shed its lining. Natural chemicals called <strong>prostaglandins</strong> trigger those contractions — higher levels often mean stronger cramping.
                </p>
                <div style={styles.subLabel}>Natural ways to ease mild discomfort</div>
                <div style={styles.bulletList}>
                  <div style={styles.bulletItem}><span>🔥</span><span><strong>Warmth:</strong> A warm compress or hot water bottle on your lower belly or back can help relax tight muscles.</span></div>
                  <div style={styles.bulletItem}><span>🧘</span><span><strong>Gentle movement:</strong> Light walking or soothing stretches may boost comfort — stop if movement increases pain.</span></div>
                  <div style={styles.bulletItem}><span>💧</span><span><strong>Rest & hydration:</strong> Warm water, soothing herbal teas, and extra rest support your body when energy dips.</span></div>
                </div>
              </article>

              <div style={styles.tipsCard}>
                <h3 style={styles.tipsTitle}>💊 Commonly used medicines (educational only)</h3>
                <p style={{ ...styles.tipText, marginBottom: 12 }}>
                  This overview explains how common over-the-counter medicines differ in general terms. <strong>It does not recommend or prescribe a specific medicine or dose for you.</strong>
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {CRAMP_MEDICINES.map((med) => (
                    <div key={med.name} style={{ ...styles.medCard, background: med.soft }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                        <span style={{ fontFamily: "'Fredoka', sans-serif", fontSize: 15, fontWeight: 600, color: "#3D1F3D" }}>{med.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 800, color: med.color, background: "#fff", borderRadius: 999, padding: "2px 9px" }}>{med.type}</span>
                      </div>
                      <p style={{ ...styles.tipText, fontSize: 12.5, marginBottom: 4 }}><strong>Generally used for:</strong> {med.usedFor}</p>
                      <p style={{ ...styles.tipText, fontSize: 12.5, marginBottom: 4 }}><strong>How it differs:</strong> {med.differences}</p>
                      <p style={{ ...styles.tipText, fontSize: 12.5 }}><strong>Precautions:</strong> {med.precautions}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div style={styles.noteCard}>
                <strong>Medical disclaimer:</strong> Bloom does not provide medical diagnoses, dosages, or prescriptions. Always check the package label and consult a doctor or pharmacist before taking medication — especially if you have existing health conditions or take other medicines. Seek medical evaluation for severe, unusual, or worsening menstrual pain, very heavy bleeding, or fainting.
              </div>
            </>
          )}
        </main>
      ) : view === "checkin" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 30 }}>🌷</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Daily Check-in Log</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Track, edit, or remove your saved moods, symptoms, digestion notes, and other factors.</p>
          </div>

          <section style={styles.tipsCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
              <h3 style={{ ...styles.tipsTitle, margin: 0 }}>Log or update a date</h3>
              {checkins.some((x) => x.date === checkinDate) && (
                <span style={styles.checkinDoneBadge}>✓ Saved</span>
              )}
            </div>
            <label style={styles.formLabel}>Date
              <input type="date" value={checkinDate} max={todayISO()} onChange={(e) => loadCheckin(e.target.value)} style={styles.input} />
            </label>
            {CHECKIN_CATEGORIES.map((cat) => {
              const stateMap = {
                mood: [checkinMood, setCheckinMood],
                symptoms: [checkinSymptoms, setCheckinSymptoms],
                digestion: [checkinDigestive, setCheckinDigestive],
                factors: [checkinFactors, setCheckinFactors],
              };
              const [values, setter] = stateMap[cat.key];
              return (
                <div key={cat.key} style={{ marginBottom: 12 }}>
                  <div style={styles.subLabel}>{cat.icon} {cat.label}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                    {cat.options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => toggleChoice(setter, values, option)}
                        style={{ ...styles.issueChip, ...(values.includes(option) ? styles.issueChipActive : {}) }}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {checkinError && <div style={{ ...styles.errorText, marginTop: 4 }}>{checkinError}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button style={styles.primaryBtn} onClick={saveCheckin}>
                {checkins.some((x) => x.date === checkinDate) ? "Update check-in" : "Save check-in"}
              </button>
              {checkins.some((x) => x.date === checkinDate) && (
                <button style={styles.dangerBtn} onClick={() => deleteCheckin(checkinDate)}>Delete</button>
              )}
            </div>
          </section>

          <h3 style={styles.sectionHeading}>Saved check-ins ({checkins.length})</h3>
          {checkins.length === 0 ? (
            <p style={styles.emptyText}>No check-ins saved yet.</p>
          ) : (
            checkins.map((entry) => (
              <article key={entry.date} style={styles.tipsCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <strong>{parseISO(entry.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</strong>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={styles.inlineLinkBtn} onClick={() => { loadCheckin(entry.date); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
                    <button style={styles.deleteBtn} onClick={() => deleteCheckin(entry.date)} aria-label="Delete check-in">✕</button>
                  </div>
                </div>
                {CHECKIN_CATEGORIES.filter((cat) => entry[cat.key]?.length).map((cat) => (
                  <p style={{ ...styles.tipText, fontSize: 12.5, marginBottom: 4 }} key={cat.key}>
                    <b>{cat.icon} {cat.label}:</b> {entry[cat.key].join(", ")}
                  </p>
                ))}
              </article>
            ))
          )}
        </main>
      ) : view === "learn" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 32 }}>🌷</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Understanding Your Cycle</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>A gentle, easy-to-read guide to how menstruation works and how to care for yourself.</p>
          </div>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>🌸 What is menstruation?</h3>
            <p style={styles.tipText}>Menstruation (a period) is the natural monthly shedding of the lining of your uterus when pregnancy has not happened. It leaves the body through the vagina as blood and tissue, usually for about 3 to 7 days.</p>
          </article>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>💡 Why do women experience periods?</h3>
            <p style={styles.tipText}>Each month, natural hormones prepare the uterus to potentially support a pregnancy by gently thickening its lining. When no fertilised egg implants, hormone levels drop and your body releases that extra lining — starting a fresh cycle.</p>
          </article>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>🔄 How does the menstrual cycle work?</h3>
            <p style={styles.tipText}>A cycle is counted from <strong>Day 1 of one period</strong> to <strong>the day before the next period starts</strong>. Many cycles fall somewhere between 21 and 35 days — every body has its own rhythm, and small month-to-month shifts are very common.</p>
          </article>

          <div style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>✨ The four menstrual phases</h3>
            <p style={{ ...styles.tipText, marginBottom: 12 }}>Here is what generally happens in your body during each phase:</p>
            <div style={styles.phaseEduGrid}>
              {[
                { key: "menstrual", desc: "Your period arrives as the uterine lining sheds. Hormone levels and energy are often lower — rest and warmth can feel especially comforting." },
                { key: "follicular", desc: "Oestrogen slowly rises while your body prepares a new egg and rebuilds the uterine lining. Energy and focus often begin to pick up." },
                { key: "ovulation", desc: "Around mid-cycle, an ovary releases an egg. Many people notice higher energy, clearer skin, or a brief mild twinge on one side." },
                { key: "luteal", desc: "Progesterone rises to support the lining. If pregnancy doesn't occur, levels dip before your period, which can bring bloating, fatigue, or mood shifts." },
              ].map((item) => (
                <div key={item.key} style={{ ...styles.phaseEduCard, background: PHASES[item.key].soft }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: PHASES[item.key].color, marginBottom: 4 }}>
                    {PHASES[item.key].emoji} {PHASES[item.key].name}
                  </div>
                  <p style={{ ...styles.tipText, fontSize: 12.5 }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>🫧 Common physical & emotional symptoms</h3>
            <div style={styles.subLabel}>Physical</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {["Cramps", "Lower backache", "Bloating", "Tender breasts", "Headaches", "Fatigue", "Cravings", "Breakouts"].map((s) => (
                <span key={s} style={styles.eduChip}>{s}</span>
              ))}
            </div>
            <div style={styles.subLabel}>Emotional</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {["Mood swings", "Irritability", "Feeling low", "Anxiety", "Brain fog", "Higher confidence"].map((s) => (
                <span key={s} style={{ ...styles.eduChip, background: "#F1E9FB", color: "#6F4CA3" }}>{s}</span>
              ))}
            </div>
            <p style={{ ...styles.caveatText, marginTop: 10 }}>Every person experiences cycles differently, and symptoms can even change from one month to the next.</p>
          </article>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>🧼 Hygiene during your period</h3>
            <div style={styles.bulletList}>
              <div style={styles.bulletItem}><span>•</span><span>Change pads, tampons, or cups regularly according to product guidelines and your flow.</span></div>
              <div style={styles.bulletItem}><span>•</span><span>Always wash your hands with soap and water before and after changing menstrual products.</span></div>
              <div style={styles.bulletItem}><span>•</span><span>Gently rinse the outer area with plain water — skip scented washes and internal douching.</span></div>
              <div style={styles.bulletItem}><span>•</span><span>Choose clean, breathable cotton underwear and stay comfortable.</span></div>
            </div>
          </article>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>💗 Caring for your body & mind</h3>
            <div style={styles.bulletList}>
              <div style={styles.bulletItem}><span>•</span><span><strong>Physical care:</strong> Sip enough water, enjoy balanced meals, use a warm pack for mild cramps, and move gently when you feel up to it.</span></div>
              <div style={styles.bulletItem}><span>•</span><span><strong>Mental care:</strong> Give yourself permission to slow down, journal your feelings, get restful sleep, and lean on people you trust.</span></div>
              <div style={styles.bulletItem}><span>•</span><span><strong>When to see a doctor:</strong> Reach out to a clinician for very heavy bleeding, severe or worsening pain, fainting, fever, unusual discharge, or sudden changes in your cycle.</span></div>
            </div>
          </article>

          <div style={styles.noteCard}>
            Cycle phases, ovulation windows, and dates shown in Bloom are estimates based on your logged history — they do not confirm ovulation and should not be used as contraception.
          </div>

          <button style={styles.primaryBtn} onClick={() => setView("dashboard")}>Go to my cycle dashboard</button>
        </main>
      ) : view === "about" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <Mascot size={68} wave={false} />
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>About Bloom</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Soft, simple menstrual wellness — made to help you feel in tune with your body.</p>
          </div>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>🌸 Why Bloom exists</h3>
            <p style={{ ...styles.tipText, marginBottom: 10 }}>
              Bloom is designed to help women understand and track their menstrual cycles in a calm, supportive space — without clutter, pressure, or confusing medical jargon.
            </p>
            <div style={styles.bulletList}>
              <div style={styles.bulletItem}><span>🌷</span><span><strong>Period tracking & predictions:</strong> Log your periods and view estimated upcoming dates and cycle phases based on your menstrual history.</span></div>
              <div style={styles.bulletItem}><span>📊</span><span><strong>Average cycle length:</strong> Automatically calculates your smoothed average cycle length from the periods you record.</span></div>
              <div style={styles.bulletItem}><span>🍽️</span><span><strong>Phase-aware food ideas:</strong> Offers dietary suggestions tailored to your menstrual phase and food preference (vegan, vegetarian, eggetarian, or non-vegetarian).</span></div>
              <div style={styles.bulletItem}><span>🧘</span><span><strong>Yoga & self-care:</strong> Combines gentle movement, rest tips, and practical menstrual wellness guidance.</span></div>
              <div style={styles.bulletItem}><span>💭</span><span><strong>Body & symptom awareness:</strong> Encourages you to notice patterns, log moods and symptoms, and build healthy everyday habits.</span></div>
              <div style={styles.bulletItem}><span>💗</span><span><strong>Physical & mental well-being:</strong> Supports both how your body feels and how your mind feels throughout every phase.</span></div>
            </div>
          </article>

          <div style={styles.noteCard}>
            Bloom is an educational wellness companion. It does not diagnose conditions such as PCOS, endometriosis, or thyroid disorders, confirm ovulation, or guarantee exact dates for future periods.
          </div>

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>💌 Contact Bloom</h3>
            <p style={{ ...styles.tipText, marginBottom: 8 }}><b>Aditi Pathania</b><br />Nurpur, Himachal Pradesh, India</p>
            <p style={{ ...styles.tipText, marginBottom: 4 }}>
              Email: <a href="mailto:aditipathania2401@gmail.com" style={styles.infoLink}>aditipathania2401@gmail.com</a>
            </p>
            <p style={styles.tipText}>
              <a href="https://www.google.com/maps/search/?api=1&query=Nurpur%2C%20Himachal%20Pradesh%2C%20India" target="_blank" rel="noreferrer" style={styles.infoLink}>View location</a>
            </p>
          </article>

          <button style={styles.primaryBtn} onClick={() => setView("dashboard")}>Explore my cycle dashboard</button>
        </main>
      ) : view === "privacy" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 30 }}>🔒</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Privacy Policy</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Honest and transparent details about how Bloom handles your information.</p>
          </div>

          {[
            {
              title: "1. Information collected",
              body: "Bloom only uses information you choose to enter into the app, such as account details, optional profile preferences, period start/end dates, and daily check-in notes.",
            },
            {
              title: "2. Personal & profile details",
              body: "If you fill out your profile, details such as your name, email address, phone number, age, weight, height, activity level, sleep hours, stress level, dietary preference, and optional health notes are used to shape your in-app guidance.",
            },
            {
              title: "3. Menstrual cycle & symptom data",
              body: "Period logs, cycle history, moods, physical symptoms, digestion notes, and lifestyle factors you log are stored solely to display your calendar, calculate cycle estimates, and show your personal history.",
            },
            {
              title: "4. How your data is stored & used",
              body: isSupabaseConfigured
                ? "This deployment is connected to a configured Supabase backend to store your account, profile, period logs, and daily check-ins so you can sign in and access your entries. Bloom does not call external AI services to process your health data."
                : "In this current preview environment, no cloud backend credentials are configured — so your account, profile, period logs, and check-ins are stored only in this browser’s localStorage on your current device. No external AI service receives your data.",
            },
            {
              title: "5. Data security & protection",
              body: isSupabaseConfigured
                ? "Access relies on your Supabase account session and project configuration. No online system can guarantee 100% security, so please use a strong, unique password and keep your device locked."
                : "Data stored in browser localStorage is not encrypted by Bloom and can be viewed by anyone with access to this browser profile or device. Avoid entering sensitive information on shared or public devices.",
            },
            {
              title: "6. Data sharing & third-party services",
              body: isSupabaseConfigured
                ? "Bloom does not sell your personal information. Data is only processed by the configured hosting and Supabase backend required to run the app. Google Fonts is loaded for typography."
                : "Bloom does not sell your personal information and does not send your health entries to external servers in this local mode. Google Fonts is loaded for typography.",
            },
            {
              title: "7. Your rights & data deletion",
              body: "You can edit your profile and delete individual period logs or daily check-ins inside the app at any time. In local browser mode, clearing this site’s browser storage removes all saved data from your device.",
            },
            {
              title: "8. Cookies & local storage",
              body: "Bloom uses essential browser storage (such as localStorage) to remember your session and, when running without a backend, your saved entries and preferences. Bloom does not use advertising trackers.",
            },
          ].map((sec) => (
            <article key={sec.title} style={styles.tipsCard}>
              <h3 style={styles.tipsTitle}>{sec.title}</h3>
              <p style={styles.tipText}>{sec.body}</p>
            </article>
          ))}

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>9. Contact information</h3>
            <p style={styles.tipText}>
              Questions about privacy or your data? Reach out to <b>Aditi Pathania</b> at{" "}
              <a href="mailto:aditipathania2401@gmail.com" style={styles.infoLink}>aditipathania2401@gmail.com</a>.
            </p>
          </article>
        </main>
      ) : view === "terms" ? (
        <main style={styles.main}>
          <div style={styles.infoHero}>
            <span style={{ fontSize: 30 }}>📄</span>
            <h2 style={{ ...styles.historyTitle, margin: "6px 0 4px" }}>Terms & Conditions</h2>
            <p style={{ ...styles.emptyText, marginBottom: 0 }}>Simple, clear terms for using Bloom as your menstrual wellness companion.</p>
          </div>

          {[
            {
              title: "1. Acceptance of terms",
              body: "By creating an account or using Bloom, you agree to these Terms & Conditions. If you do not agree with them, please stop using the app.",
            },
            {
              title: "2. Purpose of the application",
              body: "Bloom is a menstrual wellness and educational companion designed to help you log periods, view estimated cycle patterns, record daily check-ins, and read general lifestyle and menstrual health information.",
            },
            {
              title: "3. User responsibilities",
              body: "You are responsible for entering accurate dates and details, reviewing your entries, and using the app thoughtfully as an informational tool rather than a medical service.",
            },
            {
              title: "4. Accuracy & limitations of cycle predictions",
              body: "Average cycle lengths, future period dates, ovulation estimates, fertile windows, and phase labels are mathematical estimates calculated from your logged history. They may be inaccurate — especially with irregular cycles or limited history — and must never be used to prevent or plan pregnancy.",
            },
            {
              title: "5. Health & medical disclaimer",
              body: "Bloom does not provide medical advice, diagnoses (such as PCOS, thyroid conditions, or endometriosis), dosages, or prescriptions. Medication mentions are strictly educational. Always consult a qualified doctor or pharmacist for health concerns, and seek prompt medical care for severe, unusual, or worsening symptoms.",
            },
            {
              title: "6. Dietary & exercise disclaimer",
              body: "Meal ideas, approximate calorie/protein estimates, yoga poses, and self-care suggestions are general wellness guidance only. Food and gentle movement do not cure menstrual disorders. Stop any pose or activity that causes pain, and check with a healthcare professional if you have specific medical or dietary needs.",
            },
            {
              title: "7. User account responsibilities",
              body: "You are responsible for keeping your password private and logging out when using shared devices. Do not share your login credentials with others.",
            },
            {
              title: "8. Data & privacy",
              body: isSupabaseConfigured
                ? "Your use of Bloom is also governed by our Privacy Policy. This deployment stores account, profile, period, and check-in data via the configured Supabase backend."
                : "Your use of Bloom is also governed by our Privacy Policy. In this local preview mode, data is stored only in this browser's localStorage and may be lost if browser site data is cleared or you switch devices.",
            },
            {
              title: "9. Third-party services",
              body: isSupabaseConfigured
                ? "Bloom relies on its configured hosting environment, Supabase for authentication/storage, and Google Fonts for typography. External links (such as email or map links) are handled by your device or browser."
                : "Bloom loads Google Fonts for typography and uses no external AI services. External links (such as email or map links) open in your device's default apps.",
            },
            {
              title: "10. Changes to terms",
              body: "Bloom may update these Terms & Conditions as features evolve. Continued use of the app after changes means you accept the updated terms.",
            },
          ].map((sec) => (
            <article key={sec.title} style={styles.tipsCard}>
              <h3 style={styles.tipsTitle}>{sec.title}</h3>
              <p style={styles.tipText}>{sec.body}</p>
            </article>
          ))}

          <article style={styles.tipsCard}>
            <h3 style={styles.tipsTitle}>💌 Contact Us</h3>
            <p style={{ ...styles.tipText, marginBottom: 6 }}>
              Have a question, suggestion, or feedback about Bloom?
            </p>
            <p style={{ ...styles.tipText, marginBottom: 4 }}><b>Name:</b> Aditi Pathania</p>
            <p style={styles.tipText}>
              <b>Email:</b>{" "}
              <a href="mailto:aditipathania2401@gmail.com" style={styles.infoLink}>aditipathania2401@gmail.com</a>
            </p>
          </article>

          <div style={{ display: "flex", gap: 8 }}>
            <button style={styles.primaryBtn} onClick={() => setView("dashboard")}>Back to Today</button>
          </div>
        </main>
      ) : (
        <main style={styles.main}>
          <h2 style={styles.historyTitle}>Cycle history</h2>
          {sortedLogs.length === 0 && <p style={styles.emptyText}>No entries yet.</p>}
          {sortedLogs.map((l, i) => {
            const prev = sortedLogs[i + 1];
            const cycleLen = prev ? daysBetween(prev.start, l.start) : null;
            return (
              <div key={l.id} style={styles.historyRow}>
                <div>
                  <div style={styles.historyDate}>{parseISO(l.start).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</div>
                  <div style={styles.historySub}>{l.end ? `${daysBetween(l.start, l.end) + 1}d period` : "no end logged"}{cycleLen ? ` · ${cycleLen}d cycle` : ""}</div>
                </div>
                <button style={styles.deleteBtn} onClick={() => deleteLog(l.id)}>✕</button>
              </div>
            );
          })}

          {months.length > 0 && (
            <div style={styles.clearCard}>
              <div style={styles.subLabel}>Clear a month (accidental entries)</div>
              <div style={{ display: "flex", gap: 8 }}>
                <select
                  value={clearMonth || months[0]}
                  onChange={(e) => { setClearMonth(e.target.value); setConfirmClear(false); }}
                  style={{ ...styles.input, flex: 1 }}
                >
                  {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
                </select>
                <button style={styles.dangerBtn} onClick={() => setConfirmClear(true)}>Clear</button>
              </div>
              {confirmClear && (
                <div style={styles.confirmRow}>
                  <span style={styles.confirmText}>
                    Delete {logs.filter((l) => monthKey(l.start) === (clearMonth || months[0])).length} entr{logs.filter((l) => monthKey(l.start) === (clearMonth || months[0])).length === 1 ? "y" : "ies"} from {monthLabel(clearMonth || months[0])}?
                  </span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={styles.secondaryBtn} onClick={() => setConfirmClear(false)}>Cancel</button>
                    <button style={styles.dangerBtn} onClick={() => clearLogsForMonth(clearMonth || months[0])}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button style={styles.primaryBtn} onClick={() => setShowForm(true)}>+ Log period</button>

          <div style={{ borderTop: "1px solid #FBEAF0", marginTop: 8, paddingTop: 14 }}>
            <h3 style={{ ...styles.sectionHeading, marginBottom: 10 }}>🌷 Symptom & Check-in History</h3>
            {checkins.length === 0 ? (
              <p style={styles.emptyText}>No daily check-ins logged yet. You can add one right below the cycle wheel on Today or in Check-in.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {checkins.map((entry) => (
                  <article key={entry.date} style={styles.tipsCard}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <strong>{parseISO(entry.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</strong>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button style={styles.inlineLinkBtn} onClick={() => { loadCheckin(entry.date); setView("dashboard"); }}>Edit</button>
                        <button style={styles.deleteBtn} onClick={() => deleteCheckin(entry.date)} aria-label="Delete check-in">✕</button>
                      </div>
                    </div>
                    {CHECKIN_CATEGORIES.filter((cat) => entry[cat.key]?.length).map((cat) => (
                      <p style={{ ...styles.tipText, fontSize: 12.5, marginBottom: 4 }} key={cat.key}>
                        <b>{cat.icon} {cat.label}:</b> {entry[cat.key].join(", ")}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            )}
          </div>
        </main>
      )}

      {loaded && showIntro && onboardStep === "greet" && (
        <div style={styles.fullIntro}>
          <nav className="intro-line" style={{ ...styles.introNav, animationDelay: "0.2s" }} aria-label="Homepage links">
            <button type="button" style={styles.introNavLink} onClick={() => openFromIntro("about")}>About Bloom</button>
            <span style={styles.introNavDot}>·</span>
            <button type="button" style={styles.introNavLink} onClick={() => openFromIntro("learn")}>Home</button>
            <span style={styles.introNavDot}>·</span>
            <button type="button" style={styles.introNavLink} onClick={() => openFromIntro("privacy")}>Privacy Policy</button>
          </nav>

          <span className="intro-petal" style={{ left: "6%", fontSize: 22, animationDuration: "9s", animationDelay: "0s" }}>🌸</span>
          <span className="intro-petal" style={{ left: "20%", fontSize: 16, animationDuration: "7s", animationDelay: "1.1s" }}>✨</span>
          <span className="intro-petal" style={{ left: "38%", fontSize: 26, animationDuration: "10.5s", animationDelay: "0.4s" }}>🌷</span>
          <span className="intro-petal" style={{ left: "55%", fontSize: 18, animationDuration: "8s", animationDelay: "2s" }}>💮</span>
          <span className="intro-petal" style={{ left: "72%", fontSize: 22, animationDuration: "11s", animationDelay: "0.7s" }}>🌸</span>
          <span className="intro-petal" style={{ left: "88%", fontSize: 16, animationDuration: "9.5s", animationDelay: "1.6s" }}>✨</span>
          <span className="intro-petal" style={{ left: "46%", fontSize: 18, animationDuration: "8.5s", animationDelay: "2.6s" }}>🌷</span>

          <div className="intro-mascot-pop">
            <Mascot size={150} />
          </div>
          <h1 className="intro-line" style={{ ...styles.modalTitle, fontSize: 26, marginTop: 14, animationDelay: "0.35s" }}>
            {profile.name ? `Welcome, ${profile.name}!` : "Hi, I'm Bloom!"} 👋
          </h1>
          <div className="intro-line" style={{ ...styles.greetingLine, fontSize: 16, animationDelay: "0.6s" }}>{greet.emoji} {greet.text}</div>
          <div className="intro-line" style={{ ...styles.tagline, fontSize: 17, animationDelay: "0.85s" }}>Keep blooming 🌸</div>
          <button className="intro-line intro-btn" style={{ ...styles.primaryBtn, marginTop: 22, maxWidth: 240 }} onClick={finishOnboarding}>Explore Bloom 🌸</button>
        </div>
      )}

      {loaded && showIntro && onboardStep === "profile" && (
        <div style={styles.overlay}>
          <div style={styles.modal} className="pop">
            <h3 style={styles.modalTitle}>Let's personalize Bloom 🌸</h3>
            <p style={{ ...styles.emptyText, marginTop: -6 }}>
              This helps me tailor your predictions, meals, and advice. Nothing here is a diagnosis, and you can change it anytime from the 👤 icon.
            </p>
            <ProfileFields draft={profileDraft} setDraft={setProfileDraft} onToggleHealth={toggleHealthIssue} />
            <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
              <button style={styles.secondaryBtn} onClick={skipOnboardingProfile}>Skip for now</button>
              <button style={styles.primaryBtn} onClick={continueOnboardingProfile}>Continue</button>
            </div>
          </div>
        </div>
      )}

      {showProfile && (
        <div style={styles.overlay} onClick={() => setShowProfile(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h3 style={{ ...styles.modalTitle, marginBottom: 0 }}>👤 Your Bloom Profile</h3>
              <button type="button" style={styles.closeBtn} onClick={() => setShowProfile(false)} aria-label="Close profile">✕</button>
            </div>

            {!editingProfileMode ? (
              <>
                <div style={{ background: "#FFF9F5", borderRadius: 16, padding: 14, marginBottom: 14 }}>
                  {[
                    ["Name", profile.name || "Not added"],
                    ["Email", profile.email || authUser?.email || "Not added"],
                    ["Phone", profile.phone || "Not added"],
                    ["Age", profile.age ? `${profile.age} yrs` : "Not added"],
                    ["Weight", profile.weight ? `${profile.weight} kg` : "Not added"],
                    ["Height", profile.height ? `${profile.height} cm` : "Not added"],
                    ["Dietary preference", profile.dietaryPreference || "No preference"],
                    ["Activity level", profile.activityLevel || "Not added"],
                    ["Sleep pattern", profile.sleepHours || "Not added"],
                    ["Stress level", profile.stressLevel || "Not added"],
                    ["Health notes", profile.healthIssues?.length ? profile.healthIssues.join(", ") : "None added"],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", borderBottom: "1px solid #F7E8EE", fontSize: 13 }}>
                      <span style={{ color: "#8A6A80", fontWeight: 700 }}>{k}</span>
                      <span style={{ color: "#3D1F3D", fontWeight: 700, textAlign: "right" }}>{v}</span>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 11.5, color: "#9E7890", marginBottom: 12, lineHeight: 1.45 }}>
                  {isSupabaseConfigured
                    ? "Your profile, periods, and check-ins are stored privately under your Supabase account."
                    : "Preview mode: your profile, periods, and check-ins are separated per account in this browser's local storage."}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <button type="button" style={styles.primaryBtn} onClick={() => { setProfileDraft(profile); setEditingProfileMode(true); }}>
                    Edit profile
                  </button>
                  <button type="button" style={styles.dangerBtn} onClick={handleLogout}>
                    Log Out
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ ...styles.emptyText, marginTop: 0 }}>Optional — helps Bloom tailor suggestions a little better. Nothing here is a diagnosis.</p>
                <ProfileFields draft={profileDraft} setDraft={setProfileDraft} onToggleHealth={toggleHealthIssue} />
                <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                  <button type="button" style={styles.secondaryBtn} onClick={() => setEditingProfileMode(false)}>Back</button>
                  <button type="button" style={styles.primaryBtn} onClick={saveProfileEditor}>Save</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showForm && (
        <div style={styles.overlay} onClick={() => setShowForm(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>Log period</h3>
            <label style={styles.formLabel}>Start date
              <input type="date" value={form.start} max={todayISO()} onChange={(e) => setForm({ ...form, start: e.target.value })} style={styles.input} />
            </label>
            <label style={styles.formLabel}>End date (optional)
              <input type="date" value={form.end} max={todayISO()} onChange={(e) => setForm({ ...form, end: e.target.value })} style={styles.input} />
            </label>
            {error && <div style={styles.errorText}>{error}</div>}
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button style={styles.secondaryBtn} onClick={() => { setShowForm(false); setError(""); }}>Cancel</button>
              <button style={styles.primaryBtn} onClick={addLog}>Save</button>
            </div>
          </div>
        </div>
      )}
      {toast && <div style={styles.toast} role="status">{toast}</div>}
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "linear-gradient(180deg, #FFF9F5 0%, #FFF1F6 100%)", fontFamily: "'Nunito', sans-serif", color: "#3D1F3D", paddingBottom: 110, position: "relative", overflow: "hidden" },
  headerWrap: { position: "relative", zIndex: 1, padding: "16px 18px 10px", display: "flex", flexDirection: "column", gap: 10, maxWidth: 720, width: "100%", margin: "0 auto" },
  headerTopRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  brandBtn: { display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", padding: 0 },
  brandText: { fontFamily: "'Fredoka', sans-serif", fontSize: 22, fontWeight: 600, color: "#E63462" },
  navRow: { overflowX: "auto", whiteSpace: "nowrap", display: "flex", gap: 4, background: "#fff", padding: 4, borderRadius: 999, boxShadow: "0 2px 8px rgba(230,52,98,0.08)" },
  navBtn: { flex: "0 0 auto", border: "none", background: "transparent", padding: "8px 12px", borderRadius: 999, fontWeight: 700, fontSize: 12.5, color: "#B892A8", whiteSpace: "nowrap" },
  navBtnActive: { background: "#FF6B9D", color: "#fff" },
  introNav: { position: "absolute", top: 18, left: 18, zIndex: 2, display: "flex", alignItems: "center", flexWrap: "nowrap", gap: 4, padding: "6px 12px", background: "rgba(255,255,255,0.82)", borderRadius: 999, boxShadow: "0 2px 12px rgba(230,52,98,0.1)", maxWidth: "calc(100vw - 36px)", overflowX: "auto" },
  introNavLink: { border: "none", background: "transparent", color: "#8A5A75", fontSize: 12.5, fontWeight: 700, padding: "4px 6px", whiteSpace: "nowrap" },
  introNavDot: { color: "#E0B6C8", fontSize: 14, fontWeight: 700, flexShrink: 0 },
  dashFooter: { display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 6, padding: "12px 6px 4px", marginTop: 4 },
  footerLink: { border: "none", background: "transparent", color: "#9E7890", fontSize: 12.5, fontWeight: 700, padding: "4px 6px", textDecoration: "underline", textUnderlineOffset: 3 },
  infoHero: { textAlign: "center", padding: "8px 8px 2px", display: "flex", flexDirection: "column", alignItems: "center" },
  phaseEduGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10 },
  phaseEduCard: { borderRadius: 16, padding: "12px 14px" },
  eduChip: { background: "#FDE3EA", color: "#B83B64", borderRadius: 999, padding: "5px 11px", fontSize: 12, fontWeight: 700 },
  bulletList: { display: "flex", flexDirection: "column", gap: 8 },
  bulletItem: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, lineHeight: 1.5, color: "#4A3448" },
  infoLink: { color: "#E63462", fontWeight: 700, textDecoration: "none" },
  dietNote: { fontSize: 12, color: "#8A6A80", margin: "-4px 0 10px", lineHeight: 1.4 },
  chipRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#8A6A80" },
  profileChip: { background: "#FFF1F6", color: "#E63462", borderRadius: 999, padding: "3px 10px", fontSize: 11.5, fontWeight: 700 },
  toast: { position: "fixed", left: "50%", bottom: 100, transform: "translateX(-50%)", background: "#3D1F3D", color: "#fff", padding: "10px 16px", borderRadius: 999, fontSize: 13, fontWeight: 700, zIndex: 90, boxShadow: "0 6px 20px rgba(61,31,61,0.3)", pointerEvents: "none", maxWidth: "88vw", textAlign: "center" },
  headerActions: { display: "flex", alignItems: "center", gap: 8 },
  profileBtn: { width: 38, height: 38, borderRadius: "50%", border: "none", background: "#fff", boxShadow: "0 2px 8px rgba(230,52,98,0.08)", fontSize: 16, flexShrink: 0 },
  loading: { textAlign: "center", padding: 60, color: "#B892A8" },
  main: { maxWidth: 460, margin: "0 auto", padding: "0 18px", display: "flex", flexDirection: "column", gap: 16, position: "relative", zIndex: 1 },
  card: { background: "#fff", borderRadius: 24, padding: 22, boxShadow: "0 4px 20px rgba(230,52,98,0.08)" },
  emptyCard: { background: "#fff", borderRadius: 24, padding: "36px 24px", textAlign: "center", boxShadow: "0 4px 20px rgba(230,52,98,0.08)" },
  emptyTitle: { fontFamily: "'Fredoka', sans-serif", fontSize: 19, margin: "10px 0 8px" },
  emptyText: { color: "#8A6A80", fontSize: 14, lineHeight: 1.5, marginTop: 0, marginRight: 0, marginBottom: 18, marginLeft: 0 },
  greetingLine: { fontSize: 14, fontWeight: 700, color: "#B892A8", margin: "0 0 4px" },
  tagline: { fontFamily: "'Fredoka', sans-serif", fontSize: 14, color: "#FF6B9D", marginTop: 4, fontWeight: 600 },
  sectionHeading: { fontFamily: "'Fredoka', sans-serif", fontSize: 17, marginTop: 4, marginRight: 0, marginBottom: 0, marginLeft: 0 },
  phaseBadge: { display: "inline-block", padding: "6px 16px", borderRadius: 999, fontWeight: 700, fontSize: 13 },
  phaseContextLine: { fontSize: 13, fontWeight: 700, color: "#8A6A80" },
  spinningNote: { fontSize: 13, color: "#B892A8", fontWeight: 700, marginTop: 14 },
  legendRow: { display: "flex", justifyContent: "center", gap: 14, marginTop: 16, flexWrap: "wrap" },
  legendItem: { display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#8A6A80", fontWeight: 700 },
  legendDot: { width: 8, height: 8, borderRadius: "50%", display: "inline-block" },
  statsGrid: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 },
  statCard: { background: "#fff", borderRadius: 18, padding: "14px 10px", textAlign: "center", boxShadow: "0 4px 20px rgba(230,52,98,0.06)" },
  statLabel: { fontSize: 11, color: "#B892A8", fontWeight: 700, marginBottom: 4 },
  statValue: { fontFamily: "'Fredoka', sans-serif", fontSize: 17, fontWeight: 600 },
  statSub: { fontSize: 11, color: "#B892A8", fontWeight: 400 },
  noteCard: { background: "#FFF6DC", borderRadius: 16, padding: "12px 16px", fontSize: 13, color: "#7A5C1A", lineHeight: 1.5 },
  calHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  calNavBtn: { background: "#FFF1F6", border: "none", color: "#E63462", width: 30, height: 30, borderRadius: "50%", fontSize: 16, fontWeight: 700 },
  calMonthLabel: { fontFamily: "'Fredoka', sans-serif", fontSize: 15, fontWeight: 600 },
  calWeekRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 },
  calWeekday: { textAlign: "center", fontSize: 10.5, fontWeight: 800, color: "#B892A8" },
  calGrid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 },
  calCell: { aspectRatio: "1", borderRadius: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1 },
  calDayNum: { fontSize: 11, fontWeight: 700, color: "#3D1F3D" },
  calPhaseDot: { width: 4, height: 4, borderRadius: "50%", display: "inline-block" },
  tipsCard: { background: "#fff", borderRadius: 24, padding: 22, boxShadow: "0 4px 20px rgba(230,52,98,0.08)" },
  tipsTitle: { fontFamily: "'Fredoka', sans-serif", fontSize: 16, margin: "0 0 12px" },
  subLabel: { fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "#B892A8", margin: "10px 0 6px" },
  tipText: { fontSize: 13.5, lineHeight: 1.5, color: "#4A3448", marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0 },
  dietTag: { fontSize: 11.5, fontWeight: 700, color: "#2C9A5B", background: "#EFFBF3", display: "inline-block", padding: "4px 10px", borderRadius: 999, marginBottom: 10 },
  nutritionLine: { fontSize: 13.5, color: "#4A3448", lineHeight: 1.6 },
  caveatText: { fontSize: 11, color: "#B892A8", lineHeight: 1.5, marginTop: 8, fontStyle: "italic" },
  stepsCard: { background: "#fff", borderRadius: 18, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 4px 20px rgba(230,52,98,0.06)" },
  stepsLabel: { fontSize: 11, fontWeight: 800, color: "#B892A8", textTransform: "uppercase", letterSpacing: 0.5 },
  stepsValue: { fontSize: 13.5, fontWeight: 700, color: "#3D1F3D" },
  selfCareCategory: { fontSize: 12.5, fontWeight: 800, color: "#3D1F3D", marginBottom: 6 },
  selfCareRow: { display: "flex", gap: 8, marginBottom: 6, paddingLeft: 4 },
  subTabRow: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, background: "#fff", padding: 5, borderRadius: 999, boxShadow: "0 2px 10px rgba(230,52,98,0.08)" },
  subTabBtn: { border: "none", background: "transparent", padding: "9px 6px", borderRadius: 999, fontWeight: 700, fontSize: 12.5, color: "#9E7890" },
  subTabBtnActive: { background: "#FF6B9D", color: "#fff" },
  medCard: { borderRadius: 16, padding: "14px 14px" },
  yogaGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 },
  yogaCard: { background: "#FFF9F5", borderRadius: 14, padding: "12px 12px" },
  yogaTop: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  yogaDuration: { fontSize: 10, fontWeight: 700, color: "#B892A8", background: "#fff", borderRadius: 999, padding: "2px 8px" },
  yogaName: { fontSize: 12.5, fontWeight: 800, margin: "2px 0 2px", color: "#3D1F3D" },
  yogaBenefit: { fontSize: 10.5, color: "#8A6A80", lineHeight: 1.3, marginBottom: 4 },
  yogaHowTo: { fontSize: 10.5, color: "#4A3448", lineHeight: 1.4, fontStyle: "italic" },
  mealGrid: { display: "flex", flexDirection: "column", gap: 10, marginBottom: 4 },
  mealCard: { background: "#FFF9F5", borderRadius: 16, padding: "12px 14px" },
  mealHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  mealLabel: { fontSize: 12, fontWeight: 800, color: "#8A6A80" },
  refreshBtn: { background: "transparent", border: "none", fontSize: 14, padding: 2 },
  mealItem: { fontSize: 13.5, fontWeight: 700, color: "#3D1F3D", display: "flex", alignItems: "center", gap: 8, marginBottom: 4 },
  mealMacros: { fontSize: 11, color: "#B892A8", fontWeight: 700, marginBottom: 6, marginLeft: 28 },
  mealDots: { display: "flex", gap: 4, flexWrap: "wrap" },
  mealDot: { width: 5, height: 5, borderRadius: "50%", display: "inline-block" },
  inlineLinkBtn: { border: "none", background: "#FFF1F6", color: "#E63462", borderRadius: 999, padding: "4px 10px", fontSize: 11.5, fontWeight: 700 },
  backHomeBar: { position: "relative", zIndex: 2, width: "100%", padding: "14px 18px 0", display: "flex", justifyContent: "flex-start", alignItems: "center" },
  backHomeBtn: { display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid #F7D6E2", background: "rgba(255,255,255,0.9)", color: "#8A5A75", borderRadius: 999, padding: "6px 14px", fontSize: 12.5, fontWeight: 700, boxShadow: "0 2px 10px rgba(230,52,98,0.08)", whiteSpace: "nowrap" },
  phaseSelectChip: { border: "none", borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 700 },
  dietFilterRow: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 },
  dietFilterBtn: { flex: "0 0 auto", border: "1px solid #F0D8E0", background: "#fff", color: "#8A6A80", borderRadius: 999, padding: "7px 13px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" },
  dietFilterBtnActive: { background: "#FF6B9D", color: "#fff", border: "1px solid #FF6B9D" },
  foodInfoList: { display: "flex", flexDirection: "column", gap: 9 },
  dietCardHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 },
  dietCardFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 10 },
  dietRangeText: { fontSize: 11, fontWeight: 700, color: "#B892A8", whiteSpace: "nowrap" },
  foodInfoCard: { background: "#FFF9F5", borderRadius: 15, padding: "11px 13px" },
  foodInfoTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 4 },
  foodInfoTitleRow: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 },
  foodInfoName: { fontSize: 13.5, fontWeight: 700, color: "#3D1F3D", lineHeight: 1.3 },
  foodInfoServing: { fontSize: 11, color: "#9E7890", fontWeight: 600 },
  foodMacroPill: { flexShrink: 0, background: "#fff", color: "#8A6A80", borderRadius: 999, padding: "3px 8px", fontSize: 10.5, fontWeight: 700, border: "1px solid #F3E2E9" },
  foodInfoBenefit: { fontSize: 12, color: "#5C4359", lineHeight: 1.45, marginLeft: 28 },
  checkinDoneBadge: { fontSize: 11, fontWeight: 800, color: "#2C9A5B", background: "#EFFBF3", padding: "4px 10px", borderRadius: 999 },
  primaryBtn: { background: "#FF6B9D", color: "#fff", border: "none", borderRadius: 16, padding: "14px 20px", fontWeight: 700, fontSize: 15, width: "100%", boxShadow: "0 4px 14px rgba(255,107,157,0.35)" },
  secondaryBtn: { background: "#F5EAF0", color: "#8A6A80", border: "none", borderRadius: 16, padding: "14px 20px", fontWeight: 700, fontSize: 15, flex: 1 },
  dangerBtn: { background: "#FDEDEA", color: "#C6522F", border: "none", borderRadius: 16, padding: "14px 18px", fontWeight: 700, fontSize: 14 },
  linkOutBtn: { flex: 1, background: "#FFF1F6", color: "#E63462", border: "none", borderRadius: 14, padding: "10px 12px", fontWeight: 700, fontSize: 12.5 },
  historyTitle: { fontFamily: "'Fredoka', sans-serif", fontSize: 20, margin: "4px 0 4px" },
  historyRow: { background: "#fff", borderRadius: 16, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 10px rgba(230,52,98,0.06)" },
  historyDate: { fontWeight: 700, fontSize: 14 },
  historySub: { fontSize: 12, color: "#B892A8", marginTop: 2 },
  deleteBtn: { background: "transparent", border: "none", color: "#D8A8B8", fontSize: 16, fontWeight: 700 },
  clearCard: { background: "#fff", borderRadius: 18, padding: "14px 16px", boxShadow: "0 2px 10px rgba(230,52,98,0.06)" },
  confirmRow: { marginTop: 10, display: "flex", flexDirection: "column", gap: 8 },
  confirmText: { fontSize: 12.5, color: "#C6522F", lineHeight: 1.4 },
  forecastCard: { background: "#fff", borderRadius: 18, padding: "14px 16px", boxShadow: "0 2px 12px rgba(230,52,98,0.06)" },
  forecastHeader: { display: "flex", justifyContent: "space-between", marginBottom: 8 },
  forecastCycleLabel: { fontFamily: "'Fredoka', sans-serif", fontWeight: 600, fontSize: 13.5, color: "#E63462" },
  forecastUncertainty: { fontSize: 11, color: "#B892A8" },
  forecastRow: { display: "flex", justifyContent: "space-between", fontSize: 13, color: "#4A3448", padding: "3px 0" },
  overlay: { position: "fixed", inset: 0, background: "rgba(61,31,61,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 },
  fullIntro: {
    position: "fixed", inset: 0, zIndex: 60, overflow: "hidden",
    background: "radial-gradient(circle at 30% 15%, #FFE3EE 0%, #FFF6EF 45%, #FFEFE0 100%)",
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    textAlign: "center", padding: "20px 28px",
  },
  modal: { background: "#fff", borderRadius: "24px 24px 0 0", padding: 26, width: "100%", maxWidth: 460, maxHeight: "85vh", overflowY: "auto" },
  modalTitle: { fontFamily: "'Fredoka', sans-serif", fontSize: 19, marginTop: 0, marginRight: 0, marginBottom: 4, marginLeft: 0 },
  formLabel: { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 700, color: "#8A6A80", marginBottom: 14 },
  input: { border: "1px solid #F0D8E0", borderRadius: 12, padding: "10px 12px", fontSize: 14, color: "#3D1F3D", width: "100%" },
  errorText: { color: "#E63462", fontSize: 13, marginTop: -6, marginBottom: 8 },
  issueChip: { border: "1px solid #F0D8E0", background: "#fff", color: "#8A6A80", borderRadius: 999, padding: "7px 13px", fontSize: 12.5, fontWeight: 700, margin: "0 6px 6px 0" },
  issueChipActive: { background: "#FF6B9D", color: "#fff", border: "1px solid #FF6B9D" },
  closeBtn: { background: "transparent", border: "none", color: "#B892A8", fontSize: 16, fontWeight: 700 },
};
