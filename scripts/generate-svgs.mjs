import fs from "node:fs";
import path from "node:path";

const questions = [
  // quant-3d-solids (5)
  { media_rel_path: "questions/svg/quant-3d-solids/quant-3d-solids-58736afbb4.svg", kind: "cube", title: "مكعب حجمه 64 سم³ — المساحة السطحية", edge: "ل = 4 سم", note: "6 × ل² = 96 سم²" },
  { media_rel_path: "questions/svg/quant-3d-solids/quant-3d-solids-8ad28c3347.svg", kind: "prism", title: "منشور ثلاثي قاعدته مثلث قائم (6 سم، 8 سم)", baseLegs: "القاعدة: 6 سم و 8 سم", height: "الارتفاع = 10 سم", note: "الحجم = 240 سم³" },
  { media_rel_path: "questions/svg/quant-3d-solids/quant-3d-solids-8f813a0801.svg", kind: "cylinder", title: "أسطوانة دائرية قائمة (ع = 2 نق)", radius: "نق = 5 سم", height: "ع = 10 سم", note: "المساحة الجانبية = 100ط" },
  { media_rel_path: "questions/svg/quant-3d-solids/quant-3d-solids-92bad8e9b0.svg", kind: "cube", title: "مكعب حجمه 125 سم³ صُغّر حرفه للنصف", edge: "الحرف الجديد = 2.5 سم", note: "الحجم الجديد = 15.625 سم³" },
  { media_rel_path: "questions/svg/quant-3d-solids/quant-3d-solids-a605e7190a.svg", kind: "cylinder", title: "أسطوانة حجمها 300ط سم³ وارتفاعها 12 سم", radius: "نق = س", height: "ع = 12 سم", note: "نق = 5 سم" },

  // quant-angles-polygons (13)
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-0184906539.svg", kind: "parallel_angles", title: "مستقيمان متوازيان وقاطع (تبادل داخلي)", ang1: "3س + 15°", ang2: "5س - 25°", note: "س = 20" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-0882d6d662.svg", kind: "parallel_angles", title: "أ ب يوازي جـ د — الزاوية س", ang1: "70°", ang2: "س", note: "س = 70°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-0f7c52bf1f.svg", kind: "parallel_angles", title: "مستقيمان متوازيان وقاطع — زاوية 65°", ang1: "65°", ang2: "س", note: "الزاوية = 65°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-1b1b35b110.svg", kind: "parallel_angles", title: "متوازيان وقاطع — أ = 70°، ب = 110°", ang1: "أ = 70°", ang2: "ب = 110°", note: "س = 50°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-1e5efcd4f0.svg", kind: "parallel_angles", title: "زاويتان متناظرتان على متوازيين", ang1: "(3س + 15)°", ang2: "75°", note: "س = 20" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-1e9e6589a0.svg", kind: "straight_line_angles", title: "زاويتان متكاملتان على مستقيم — الفرق 40°", ang1: "س = ص + 40°", ang2: "ص", note: "س = 110°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-3d466eef00.svg", kind: "parallel_angles", title: "زاويتان متبادلتان على متوازيين", ang1: "3س + 15°", ang2: "5س - 25°", note: "س = 20" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-5179a3bf0f.svg", kind: "parallel_angles", title: "زاويتان متبادلتان على متوازيين", ang1: "3س + 15°", ang2: "5س - 25°", note: "س = 20" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-a082dfffad.svg", kind: "parallel_angles", title: "زاوية داخلية 70° والمتبادلة معها", ang1: "70°", ang2: "س", note: "س = 70°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-aaa95bab5e.svg", kind: "parallel_angles", title: "زاويتان متبادلتان داخلياً", ang1: "3س + 15°", ang2: "5س - 25°", note: "س = 20" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-cca938e83b.svg", kind: "straight_line_angles", title: "زاويتان متجاورتان على مستقيم — الفرق 40°", ang1: "س = ص + 40°", ang2: "ص", note: "س = 110°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-e8095d3da4.svg", kind: "straight_line_angles", title: "زاويتان على خط مستقيم — الفرق 40°", ang1: "س = ص + 40°", ang2: "ص", note: "س = 110°" },
  { media_rel_path: "questions/svg/quant-angles-polygons/quant-angles-polygons-ecedca073c.svg", kind: "parallel_angles", title: "مستقيمان متوازيان وقاطع — زاويتان متبادلتان", ang1: "3س + 15°", ang2: "5س - 25°", note: "س = 20" },

  // quant-charts-graphs (17)
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-05a4f0ecb5.svg", kind: "bar", title: "مبيعات شركة تقنية (ألف ريال) - الربع الأول 2026", labels: ["يناير", "فبراير", "مارس"], values: [60, 75, 90] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-324317eeb5.svg", kind: "bar", title: "إنتاج الطاقة المتجددة (ميجاوات)", labels: ["الرياض", "جدة", "نيوم"], values: [220, 180, 450] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-3a64a5be33.svg", kind: "bar", title: "مبيعات الشركات (مليون ريال)", labels: ["الشركة أ", "الشركة ب", "الشركة ج", "الشركة د"], values: [55, 65, 90, 50] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-5a9123c9fb.svg", kind: "bar", title: "مبيعات الأقسام الأربعة (ألف ريال)", labels: ["الإلكترونيات", "الملابس", "الأثاث", "الأغذية"], values: [60, 50, 40, 50] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-5dd9fd9d7e.svg", kind: "grouped_bar", title: "إنتاج مصنعين (أ) و(ب) 2022-2025", labels: ["2022", "2023", "2024", "2025"], seriesA: [70, 80, 95, 110], seriesB: [45, 55, 90, 75] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-95e48e56db.svg", kind: "pie", title: "قطاع دائري للمبيعات الشهرية — رمضان 72°", angleDeg: 72, sectorLabel: "رمضان (72°)", restLabel: "باقي الأشهر (288°)" },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-a06e74db31.svg", kind: "bar", title: "مبيعات الشركة خلال 4 سنوات (ألف ريال)", labels: ["2021", "2022", "2023", "2024"], values: [40, 60, 50, 90] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-af6e36d87e.svg", kind: "grouped_bar", title: "إنتاج الطاقة الشمسية وطاقة الرياح (ميجاوات)", labels: ["المدينة (أ)", "المدينة (ب)", "المدينة (ج)"], seriesA: [450, 300, 250], seriesB: [350, 320, 200] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-c36abf0eba.svg", kind: "pie", title: "ميزانية الأسرة (12,000 ريال) — السكن 120°", angleDeg: 120, sectorLabel: "السكن (120°)", restLabel: "باقي البنود (240°)" },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-c679691695.svg", kind: "bar", title: "مبيعات الشركات (مليون ريال)", labels: ["الشركة أ", "الشركة ب", "الشركة ج", "الشركة د"], values: [50, 65, 90, 45] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-c681d34c05.svg", kind: "pie", title: "توزيع أرباح الشركة — التسويق 54°", angleDeg: 54, sectorLabel: "التسويق (54°)", restLabel: "التطوير والبقية (306°)" },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-c987b4fc6a.svg", kind: "line", title: "تطور درجات الحرارة خلال 4 ساعات (°م)", labels: ["الساعة 1", "الساعة 2", "الساعة 3", "الساعة 4"], values: [15, 17, 19, 21] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-d0e8e0334e.svg", kind: "bar", title: "مبيعات شركة تقنية خلال 4 أشهر (ألف ريال)", labels: ["يناير", "فبراير", "مارس", "أبريل"], values: [100, 150, 210, 220] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-d32515cd23.svg", kind: "bar", title: "أعداد الطلاب في الأقسام الأكاديمية", labels: ["الحاسب", "العلوم", "الآداب"], values: [200, 150, 120] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-e98b7f493b.svg", kind: "bar", title: "مبيعات شركة تقنية خلال 4 أرباع (ألف ريال)", labels: ["الربع 1", "الربع 2", "الربع 3", "الربع 4"], values: [100, 120, 240, 260] },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-f222762fc5.svg", kind: "pie", title: "موازنة شركة 360 ألف ريال — التسويق 90°", angleDeg: 90, sectorLabel: "التسويق (90°)", restLabel: "باقي الموازنة (270°)" },
  { media_rel_path: "questions/svg/quant-charts-graphs/quant-charts-graphs-f3592ff50f.svg", kind: "bar", title: "مبيعات شركة تقنية خلال أربعة فصول (ألف ريال)", labels: ["الربع الثالث", "الربع الأول", "الربع الثاني", "الربع الرابع"], values: [450, 250, 310, 300] },

  // quant-circles (13)
  { media_rel_path: "questions/svg/quant-circles/quant-circles-07235ea0af.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-0f86683d06.svg", kind: "circle_chord", title: "دائرة مركزها م، نق = 10 سم، وتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-22ee771c11.svg", kind: "circle_chord", title: "دائرة مركزها م، نق = 10 سم، وتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-26899f5ae3.svg", kind: "circle_chord", title: "وتر = 16 سم يبعد 6 سم عن المركز", radius: "نق = 10 سم (القطر = 20 سم)", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-33a10d4cc5.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-40265efe33.svg", kind: "pie", title: "قوس يمثل ربع محيط الدائرة", angleDeg: 90, sectorLabel: "قوس الربع (90°)", restLabel: "باقي المحيط (270°)" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-54b669b78f.svg", kind: "circle_chord", title: "دائرة مركزها م، نق = 10 سم، وتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-6717056616.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر يبعد 6 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-9809e891dc.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-a4a0b47764.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-b4602acdbc.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر يبعد 6 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-d1206bd527.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },
  { media_rel_path: "questions/svg/quant-circles/quant-circles-d62c21456b.svg", kind: "circle_chord", title: "دائرة نق = 10 سم ووتر = 16 سم", radius: "نق = 10 سم", chord: "الوتر = 16 سم", dist: "البعد = 6 سم" },

  // quant-shaded-areas (13)
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-1253291607.svg", kind: "four_quadrants", title: "مربع ضلعه 10 سم وأربعة أرباع دوائر", side: "10 سم", note: "المساحة المظللة = 100 - 25ط" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-1d85a669fa.svg", kind: "square_circle", title: "مربع ضلعه 10 سم ودوائر داخلية", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-2a5c700dc4.svg", kind: "square_circle", title: "مربع ضلعه 10 سم وأكبر دائرة بداخله", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-2ada86402c.svg", kind: "square_circle", title: "مربع ضلعه 10 سم وأكبر دائرة بداخله", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-3cf42d7608.svg", kind: "four_circles", title: "مربع ضلعه 10 سم وأربع دوائر متطابقة", side: "10 سم", note: "المساحة غير المظللة ≈ 21.5 سم²" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-431d00c59f.svg", kind: "one_quadrant", title: "مربع ضلعه 10 سم وربع دائرة بداخله", side: "10 سم", note: "الجزء غير المظلل ≈ 21.5 سم²" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-7042a850bf.svg", kind: "square_circle", title: "مربع ضلعه 10 سم ودائرة داخلية", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-8cf1d0f805.svg", kind: "square_circle", title: "مربع ضلعه 10 سم ودائرة كبرى داخلية", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-bd5189684d.svg", kind: "square_circle", title: "مربع ضلعه 10 سم وأكبر دائرة بداخله", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-bdc0a97460.svg", kind: "square_circle", title: "مربع ضلعه 10 سم ودائرة داخلية", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-cbaa809feb.svg", kind: "four_quadrants", title: "مربع ضلعه 10 سم وأربعة أرباع دوائر", side: "10 سم", note: "المساحة المظللة = (100 - 25ط) سم²" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-dcc98505c5.svg", kind: "square_circle", title: "مربع ضلعه 10 سم ودائرة داخلية", side: "10 سم", radius: "نق = 5 سم" },
  { media_rel_path: "questions/svg/quant-shaded-areas/quant-shaded-areas-f4856fea3d.svg", kind: "square_circle", title: "مربع ضلعه 10 سم وأكبر دائرة بداخله", side: "10 سم", radius: "نق = 5 سم" },

  // quant-triangles-pythagoras (18)
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-12c18a9006.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 10 سم والوتر يزيد 2 سم", a: "10 سم", b: "س - 2", c: "الوتر = س (26 سم)" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-13fc67968c.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 9 سم والوتر يزيد 3 سم", a: "9 سم", b: "س (12 سم)", c: "الوتر = 15 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-273d79a563.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 10 سم والوتر يزيد 2 سم", a: "10 سم", b: "ب (24 سم)", c: "الوتر = 26 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-280a82c059.svg", kind: "right_triangle", title: "مثلث قائم — ضلعاه 6 سم و 8 سم", a: "6 سم", b: "8 سم", c: "الوتر = 10 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-2be002126e.svg", kind: "right_triangle", title: "مثلث قائم — الوتر 25 سم وضلع 20 سم", a: "س (15 سم)", b: "20 سم", c: "الوتر = 25 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-3c953e7b75.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 6 سم والوتر 10 سم", a: "6 سم", b: "8 سم", c: "الوتر = 10 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-629f79a7c4.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 9 سم والوتر يزيد 3 سم", a: "9 سم", b: "س (12 سم)", c: "الوتر = 15 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-74f8fd136a.svg", kind: "right_triangle", title: "حوض مثلث قائم — ضلع 6 م والوتر 10 م", a: "6 م", b: "8 م", c: "الوتر = 10 م" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-8b44a960c2.svg", kind: "right_triangle", title: "مثلث قائم — ب جـ = 12 سم وجـ د = 8 سم", a: "ب جـ = 12 سم", b: "جـ د = 8 سم", c: "ب د = 4√13 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-9057ec2756.svg", kind: "right_triangle", title: "مثلث قائم — الضلع الأصغر 9 سم والوتر 15 سم", a: "9 سم", b: "12 سم", c: "الوتر = 15 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-a83a3bbd41.svg", kind: "right_triangle", title: "مثلث قائم — ضلعاه 6 سم و 8 سم", a: "6 سم", b: "8 سم", c: "الوتر = 10 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-a9c500ed0c.svg", kind: "right_triangle", title: "مثلث قائم في ب — أ ب = 12 سم و أ جـ = 20 سم", a: "أ ب = 12 سم", b: "ب جـ = 16 سم", c: "أ جـ = 20 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-bf6c51e52b.svg", kind: "right_triangle", title: "قطعة أرض مثلثة قائمة — 10 م و 24 م", a: "10 م", b: "24 م", c: "الوتر = 26 م" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-e0393e6724.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 10 سم والوتر 26 سم", a: "10 سم", b: "24 سم", c: "الوتر = 26 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-eff7df444f.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 10 سم والوتر يزيد 2 سم", a: "10 سم", b: "س (24 سم)", c: "الوتر = 26 سم" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-fb107c27ae.svg", kind: "right_triangle", title: "قطعة أرض مثلثة — القاعدة 10 م والوتر 26 م", a: "24 م", b: "القاعدة = 10 م", c: "الوتر = 26 م" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-fda3843f90.svg", kind: "right_triangle", title: "مثلث قائم — ضلعاه 6 سم و 8 سم", a: "6 سم", b: "8 سم", c: "الوتر = س (10 سم)" },
  { media_rel_path: "questions/svg/quant-triangles-pythagoras/quant-triangles-pythagoras-fe1676e36e.svg", kind: "right_triangle", title: "مثلث قائم — ضلع 6 سم والوتر 10 سم", a: "6 سم", b: "8 سم", c: "الوتر = 10 سم" }
];

const ARABIC_INDIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
const GAT_VAR_MAP = { x: "س", X: "س", y: "ص", Y: "ص", z: "ع", Z: "ع" };

function toGatArabicNotation(str = "") {
  return String(str)
    .replace(/(?<![\\A-Za-z])([xyzXYZ])(?![A-Za-z])/g, (m) => GAT_VAR_MAP[m] ?? m)
    .replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
}

function escapeXml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmtGat(str = "") {
  return escapeXml(toGatArabicNotation(str));
}

function renderSvg(q) {
  const header = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360" dir="rtl" direction="rtl"><rect width="640" height="360" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/><text x="320" y="34" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="16" font-weight="bold" fill="#0f172a">${fmtGat(q.title || "شكل توضيحي")}</text>`;

  if (q.kind === "bar") {
    const maxVal = Math.max(...q.values, 1);
    const barW = 64, gap = 34;
    const totalW = q.values.length * barW + (q.values.length - 1) * gap;
    const startX = (640 - totalW) / 2, baseY = 285, maxH = 180;
    let body = `<line x1="70" y1="${baseY}" x2="570" y2="${baseY}" stroke="#475569" stroke-width="2"/>`;
    q.values.forEach((val, idx) => {
      const h = Math.round((val / maxVal) * maxH);
      const x = startX + idx * (barW + gap), y = baseY - h;
      body += `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="#2563eb"/><text x="${x + barW / 2}" y="${y - 8}" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="14" font-weight="bold" fill="#0f172a">${fmtGat(val)}</text><text x="${x + barW / 2}" y="${baseY + 24}" text-anchor="middle" direction="rtl" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(q.labels[idx])}</text>`;
    });
    return `${header}${body}</svg>`;
  }

  if (q.kind === "grouped_bar") {
    const maxVal = Math.max(...q.seriesA, ...q.seriesB, 1);
    const groupW = 76, gap = 38;
    const totalW = q.labels.length * groupW + (q.labels.length - 1) * gap;
    const startX = (640 - totalW) / 2, baseY = 280, maxH = 175;
    let body = `<line x1="70" y1="${baseY}" x2="570" y2="${baseY}" stroke="#475569" stroke-width="2"/>`;
    q.labels.forEach((lbl, idx) => {
      const gx = startX + idx * (groupW + gap);
      const hA = Math.round((q.seriesA[idx] / maxVal) * maxH);
      const hB = Math.round((q.seriesB[idx] / maxVal) * maxH);
      body += `<rect x="${gx}" y="${baseY - hA}" width="32" height="${hA}" rx="4" fill="#2563eb"/><text x="${gx + 16}" y="${baseY - hA - 6}" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="12" font-weight="bold" fill="#1e3a8a">${fmtGat(q.seriesA[idx])}</text><rect x="${gx + 38}" y="${baseY - hB}" width="32" height="${hB}" rx="4" fill="#0d9488"/><text x="${gx + 54}" y="${baseY - hB - 6}" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="12" font-weight="bold" fill="#115e59">${fmtGat(q.seriesB[idx])}</text><text x="${gx + 35}" y="${baseY + 24}" text-anchor="middle" direction="rtl" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(lbl)}</text>`;
    });
    return `${header}${body}</svg>`;
  }

  if (q.kind === "line") {
    const maxVal = Math.max(...q.values, 1), minVal = Math.min(...q.values, 0);
    const span = Math.max(maxVal - minVal, 1), baseY = 280, topY = 85, plotH = baseY - topY, stepX = 115, startX = 145;
    const pts = q.values.map((val, i) => ({ x: startX + i * stepX, y: baseY - ((val - minVal) / span) * plotH, val, label: q.labels[i] }));
    const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(" ");
    let body = `<line x1="90" y1="${baseY}" x2="550" y2="${baseY}" stroke="#475569" stroke-width="2"/><polyline fill="none" stroke="#0284c7" stroke-width="3.5" points="${polyPoints}"/>`;
    for (const p of pts) {
      body += `<circle cx="${p.x}" cy="${p.y}" r="5.5" fill="#0f172a"/><text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="14" font-weight="bold" fill="#0f172a">${fmtGat(p.val)}</text><text x="${p.x}" y="${baseY + 24}" text-anchor="middle" direction="rtl" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(p.label)}</text>`;
    }
    return `${header}${body}</svg>`;
  }

  if (q.kind === "pie") {
    const cx = 230, cy = 200, r = 98;
    const rad = ((q.angleDeg || 90) * Math.PI) / 180;
    const x2 = cx + r * Math.cos(rad), y2 = cy - r * Math.sin(rad);
    const largeArc = (q.angleDeg || 90) > 180 ? 1 : 0;
    return `${header}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/><path d="M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="#2563eb" stroke="#1e293b" stroke-width="2"/><rect x="578" y="145" width="18" height="18" rx="3" fill="#2563eb"/><text x="568" y="159" text-anchor="start" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" font-weight="bold" fill="#0f172a">${fmtGat(q.sectorLabel)}</text><rect x="578" y="185" width="18" height="18" rx="3" fill="#e2e8f0" stroke="#1e293b" stroke-width="1"/><text x="568" y="199" text-anchor="start" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#334155">${fmtGat(q.restLabel)}</text></svg>`;
  }

  if (q.kind === "circle_chord") {
    return `${header}<circle cx="320" cy="195" r="102" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5"/><circle cx="320" cy="195" r="4" fill="#0f172a"/><text x="332" y="190" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">م</text><line x1="248" y1="264" x2="392" y2="264" stroke="#2563eb" stroke-width="3"/><line x1="320" y1="195" x2="320" y2="264" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,4"/><line x1="320" y1="195" x2="392" y2="264" stroke="#059669" stroke-width="2"/><text x="320" y="290" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#1e293b">${fmtGat(q.chord)}</text><text x="488" y="220" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13.5" fill="#059669">${fmtGat(q.radius)}</text><text x="260" y="235" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13.5" fill="#dc2626">${fmtGat(q.dist)}</text></svg>`;
  }

  if (q.kind === "square_circle") {
    return `${header}<rect x="220" y="95" width="200" height="200" fill="#dbeafe" stroke="#1e293b" stroke-width="2.5"/><circle cx="320" cy="195" r="100" fill="#ffffff" stroke="#2563eb" stroke-width="2.5"/><line x1="320" y1="195" x2="420" y2="195" stroke="#dc2626" stroke-width="2"/><text x="370" y="188" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#dc2626">${fmtGat(q.radius)}</text><text x="320" y="318" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">الضلع = ${fmtGat(q.side)}</text></svg>`;
  }

  if (q.kind === "four_quadrants") {
    return `${header}<rect x="220" y="95" width="200" height="200" fill="#93c5fd" stroke="#1e293b" stroke-width="2.5"/><path d="M 220 95 L 320 95 A 100 100 0 0 1 220 195 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/><path d="M 420 95 L 420 195 A 100 100 0 0 1 320 95 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/><path d="M 420 295 L 320 295 A 100 100 0 0 1 420 195 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/><path d="M 220 295 L 220 195 A 100 100 0 0 1 320 295 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/><text x="320" y="320" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">الضلع = ${fmtGat(q.side)} — ${fmtGat(q.note || "")}</text></svg>`;
  }

  if (q.kind === "four_circles") {
    return `${header}<rect x="220" y="95" width="200" height="200" fill="#dbeafe" stroke="#1e293b" stroke-width="2.5"/><circle cx="270" cy="145" r="50" fill="#ffffff" stroke="#2563eb" stroke-width="2"/><circle cx="370" cy="145" r="50" fill="#ffffff" stroke="#2563eb" stroke-width="2"/><circle cx="270" cy="245" r="50" fill="#ffffff" stroke="#2563eb" stroke-width="2"/><circle cx="370" cy="245" r="50" fill="#ffffff" stroke="#2563eb" stroke-width="2"/><text x="320" y="320" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">الضلع = ${fmtGat(q.side)} — ${fmtGat(q.note || "")}</text></svg>`;
  }

  if (q.kind === "one_quadrant") {
    return `${header}<rect x="220" y="95" width="200" height="200" fill="#dbeafe" stroke="#1e293b" stroke-width="2.5"/><path d="M 220 295 L 220 95 A 200 200 0 0 1 420 295 Z" fill="#ffffff" stroke="#2563eb" stroke-width="2.2"/><text x="320" y="320" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">الضلع = ${fmtGat(q.side)} — ${fmtGat(q.note || "")}</text></svg>`;
  }

  if (q.kind === "right_triangle") {
    return `${header}<polygon points="210,275 430,275 210,115" fill="#eff6ff" stroke="#1e293b" stroke-width="2.5"/><polyline points="210,257 228,257 228,275" fill="none" stroke="#1e293b" stroke-width="2"/><text x="320" y="300" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">${fmtGat(q.b)}</text><text x="148" y="200" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">${fmtGat(q.a)}</text><text x="395" y="182" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#2563eb">${fmtGat(q.c)}</text></svg>`;
  }

  if (q.kind === "prism") {
    return `${header}<polygon points="190,260 320,260 190,150" fill="#bae6fd" stroke="#0f172a" stroke-width="2.2"/><polygon points="190,150 250,115 380,225 320,260" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.2"/><text x="255" y="282" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#0f172a">${fmtGat(q.baseLegs)}</text><text x="435" y="170" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#0f172a">${fmtGat(q.height)}</text><text x="320" y="315" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(q.note || "")}</text></svg>`;
  }

  if (q.kind === "cylinder") {
    return `${header}<ellipse cx="320" cy="115" rx="75" ry="22" fill="#bae6fd" stroke="#0f172a" stroke-width="2.2"/><path d="M 245 115 L 245 255 A 75 22 0 0 0 395 255 L 395 115" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.2"/><ellipse cx="320" cy="255" rx="75" ry="22" fill="none" stroke="#0f172a" stroke-width="1.8" stroke-dasharray="5,4"/><text x="320" y="120" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#0f172a">${fmtGat(q.radius)}</text><text x="455" y="188" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#0f172a">${fmtGat(q.height)}</text><text x="320" y="315" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(q.note || "")}</text></svg>`;
  }

  return `${header}<rect x="235" y="130" width="130" height="130" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.2"/><polygon points="235,130 280,95 410,95 365,130" fill="#bae6fd" stroke="#0f172a" stroke-width="2.2"/><polygon points="365,130 410,95 410,225 365,260" fill="#7dd3fc" stroke="#0f172a" stroke-width="2.2"/><text x="300" y="284" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="14" fill="#0f172a">${fmtGat(q.edge)}</text><text x="320" y="315" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="13" fill="#334155">${fmtGat(q.note || "")}</text></svg>`;
}

const outRoot = path.resolve("D:/gat-pilot-platform/public/questions/svg");
for (const q of questions) {
  const relUnderSvg = q.media_rel_path.replace(/^questions\/svg\//, "");
  const fullPath = path.join(outRoot, ...relUnderSvg.split("/"));
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, renderSvg(q), "utf8");
}
console.log(`Generated ${questions.length} SVG files in ${outRoot}`);
