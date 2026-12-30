// Everyday foods with friendly names and household portions.
// Columns: name | aliases | unit | kcal per unit | grams per unit | sizes (optional, kcal by size)
// Calories are rounded from USDA FoodData Central values for the stated portion. See src/data/SOURCES.md.
export const COMMON = `
egg | eggs, whole egg, large egg | piece | 72 | 50 | small=54 medium=63 large=72 jumbo=90
fried egg | eggs fried, sunny side up | piece | 90 | 46
scrambled eggs | scrambled egg | serving | 200 | 120
omelet | plain omelette, cheese omelette, omelette plain | serving | 190 | 120
egg white | egg whites | piece | 17 | 33
white bread | bread, sandwich bread | slice | 75 | 28
whole wheat bread | brown bread, wheat bread, multigrain bread, whole grain bread | slice | 80 | 32
toast | toasted bread, buttered toast | slice | 80 | 27
sourdough bread | sourdough | slice | 95 | 36
bagel | plain bagel | piece | 280 | 105
english muffin | | piece | 130 | 57
croissant | butter croissant | piece | 230 | 57
muffin | blueberry muffin | piece | 400 | 113
pancake | pancakes | piece | 90 | 38
waffle | waffles | piece | 220 | 75
flour tortilla | tortilla, wrap | piece | 140 | 45
corn tortilla | | piece | 52 | 24
butter | salted butter | tsp | 34 | 4.7
margarine | | tsp | 34 | 4.7
peanut butter | | tbsp | 95 | 16
almond butter | | tbsp | 98 | 16
jam | jelly, fruit preserve | tbsp | 55 | 20
honey | | tbsp | 64 | 21
sugar | white sugar, table sugar | tsp | 16 | 4.2
maple syrup | syrup | tbsp | 52 | 20
cream cheese | | tbsp | 50 | 15
olive oil | oil, cooking oil, vegetable oil, sunflower oil | tbsp | 120 | 14
mayonnaise | mayo | tbsp | 94 | 14
ketchup | tomato ketchup | tbsp | 20 | 17
mustard | | tsp | 3 | 5
salad dressing | ranch, vinaigrette, caesar dressing | tbsp | 70 | 15
hummus | | tbsp | 25 | 15
salsa | | tbsp | 5 | 16
soy sauce | | tbsp | 9 | 16
sour cream | | tbsp | 24 | 12
heavy cream | cream | tbsp | 52 | 15
coffee black | black coffee, americano, espresso, drip coffee | cup | 2 | 240
coffee with milk | coffee with cream, white coffee | cup | 40 | 240
latte | cafe latte | cup | 190 | 360
cappuccino | | cup | 130 | 360
mocha | cafe mocha | cup | 290 | 360
milk | whole milk, full fat milk, full cream milk | cup | 150 | 244
low fat milk | 2% milk, toned milk, reduced fat milk | cup | 122 | 244
skim milk | nonfat milk, fat free milk, double toned milk | cup | 83 | 245
almond milk | unsweetened almond milk | cup | 30 | 240
soy milk | | cup | 100 | 243
oat milk | | cup | 120 | 240
oatmeal | oats, porridge, cooked oats, rolled oats cooked | cup | 165 | 240
breakfast cereal | cereal, corn flakes, cornflakes, cheerios | cup | 110 | 30
granola | muesli | cup | 560 | 120
yogurt | plain yogurt, yoghurt cup | cup | 150 | 245
greek yogurt | greek yoghurt, nonfat greek yogurt | serving | 100 | 170
cottage cheese | | cup | 220 | 226
cheese | cheddar, cheddar cheese, cheese slice, american cheese | slice | 110 | 28
mozzarella | mozzarella cheese | slice | 85 | 28
string cheese | | piece | 80 | 28
parmesan | parmesan cheese | tbsp | 22 | 5
banana | bananas | piece | 105 | 118 | small=90 medium=105 large=121
apple | apples | piece | 95 | 182 | small=77 medium=95 large=116
orange | oranges | piece | 62 | 131
grapes | | cup | 104 | 151
strawberries | strawberry | cup | 50 | 152
blueberries | blueberry | cup | 85 | 148
raspberries | raspberry | cup | 64 | 123
mango | mangoes, aam | piece | 200 | 336
pineapple | | cup | 82 | 165
watermelon | tarbooz | cup | 46 | 152
cantaloupe | melon, muskmelon, kharbuja | cup | 54 | 160
pear | pears | piece | 100 | 178
peach | peaches | piece | 59 | 150
plum | plums | piece | 30 | 66
kiwi | kiwifruit | piece | 42 | 69
cherries | cherry | cup | 87 | 138
dates | date, khajur, medjool date | piece | 66 | 24
raisins | kishmish | tbsp | 30 | 9
avocado | | piece | 240 | 150
almonds | almond, badam | piece | 7 | 1.2
walnuts | walnut, akhrot | piece | 26 | 4
cashews | cashew, kaju | piece | 9 | 1.6
peanuts | groundnuts, moongphali | handful | 160 | 28
pistachios | pista | piece | 4 | 0.7
mixed nuts | nuts, trail mix | handful | 170 | 28
chia seeds | | tbsp | 60 | 12
flax seeds | flaxseed, alsi | tbsp | 55 | 10
green salad | salad, garden salad, side salad, lettuce salad | bowl | 20 | 85
caesar salad | | bowl | 360 | 200
cucumber | kheera | cup | 16 | 119
tomato | tomatoes | piece | 22 | 123
carrot | carrots, gajar | piece | 25 | 61
broccoli | | cup | 55 | 156
spinach | cooked spinach | cup | 41 | 180
corn | sweet corn, corn on the cob, bhutta | piece | 90 | 100
baked potato | potato, boiled potato | piece | 160 | 173
sweet potato | shakarkandi | piece | 110 | 130
mashed potatoes | mashed potato | cup | 210 | 210
french fries | fries, chips fries | serving | 365 | 117
chicken breast | grilled chicken, grilled chicken breast, chicken | piece | 280 | 172
chicken thigh | | piece | 210 | 100
fried chicken | | piece | 300 | 120
chicken nuggets | nuggets | piece | 48 | 16
chicken wings | wings, buffalo wings | piece | 90 | 32
rotisserie chicken | roast chicken | serving | 250 | 120
turkey | turkey breast, roast turkey | serving | 160 | 100
turkey slice | deli turkey | slice | 25 | 21
ham | ham slice | slice | 30 | 28
bacon | bacon strip | slice | 43 | 8
sausage | breakfast sausage, sausage link | piece | 90 | 25
hot dog | frankfurter | piece | 150 | 45
ground beef | minced beef, beef mince | serving | 280 | 113
steak | beef steak, sirloin, ribeye | piece | 540 | 227
pork chop | | piece | 280 | 145
salmon | salmon fillet, grilled salmon | piece | 350 | 170
tuna | canned tuna, tuna can | serving | 120 | 100
shrimp | prawns, grilled shrimp | serving | 100 | 100
white fish | cod, tilapia, basa, fish fillet | piece | 130 | 120
tofu | firm tofu | serving | 145 | 126
pasta | spaghetti, penne, macaroni, cooked pasta | cup | 220 | 140
spaghetti bolognese | pasta bolognese, spaghetti with meat sauce | plate | 600 | 400
mac and cheese | macaroni and cheese | cup | 400 | 200
lasagna | lasagne | piece | 380 | 250
quinoa | | cup | 222 | 185
couscous | | cup | 176 | 157
noodles | egg noodles | cup | 220 | 160
ramen | ramen bowl | bowl | 450 | 500
pizza | pizza slice, cheese pizza, pepperoni pizza | slice | 285 | 107
burger | hamburger | piece | 500 | 220
cheeseburger | | piece | 550 | 230
veggie burger | | piece | 400 | 200
sandwich | turkey sandwich, ham sandwich, chicken sandwich | piece | 350 | 200
sub | subway sandwich, 6 inch sub, hoagie | piece | 400 | 230
grilled cheese | grilled cheese sandwich | piece | 400 | 120
burrito | bean burrito, chicken burrito | piece | 700 | 330
taco | tacos | piece | 170 | 80
quesadilla | | piece | 500 | 180
sushi roll | california roll, maki | piece | 32 | 30
pad thai | | plate | 600 | 350
chicken soup | chicken noodle soup | cup | 90 | 240
tomato soup | | cup | 100 | 245
lentil soup | | cup | 180 | 248
soup | vegetable soup, veg soup | cup | 80 | 240
ice cream | icecream | scoop | 140 | 66
frozen yogurt | froyo | cup | 220 | 170
chocolate bar | chocolate, milk chocolate | piece | 230 | 44
dark chocolate | | piece | 55 | 10
cookie | cookies, biscuit, chocolate chip cookie | piece | 80 | 16
cake | cake slice, chocolate cake | slice | 350 | 95
brownie | | piece | 230 | 56
donut | doughnut | piece | 250 | 60
chips | potato chips, crisps, lays | serving | 150 | 28
popcorn | air popped popcorn | cup | 31 | 8
crackers | cracker | piece | 16 | 4
pretzels | | serving | 110 | 28
protein bar | | piece | 210 | 60
granola bar | cereal bar | piece | 120 | 28
rice cake | rice cakes | piece | 35 | 9
orange juice | oj, juice | cup | 112 | 248
apple juice | | cup | 114 | 248
smoothie | fruit smoothie | cup | 150 | 240
protein shake | protein powder, whey, whey protein | scoop | 120 | 30
soda | coke, pepsi, cola, soft drink, sprite | can | 140 | 355
diet soda | diet coke, coke zero, pepsi max | can | 0 | 355
beer | | can | 150 | 355
light beer | | can | 100 | 355
wine | red wine, white wine | glass | 125 | 150
whiskey | whisky, vodka, rum, gin, scotch | shot | 97 | 42
cocktail | margarita | glass | 250 | 200
bubble tea | boba, boba tea | cup | 300 | 470
hot chocolate | cocoa | cup | 190 | 250
sports drink | gatorade | bottle | 140 | 591
energy drink | red bull | can | 110 | 250
water | | glass | 0 | 250
`;
