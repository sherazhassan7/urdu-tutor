# Prompt ablation — is the system prompt helping or hurting?

**Method.** Same model (`claude-sonnet-5`), same settings (max_tokens 1500, thinking disabled, default temperature). Only the system prompt differs. Responses are shuffled per question and unlabelled — read them blind, then check the key at the bottom.

- **A** — current full `prompts/system.md` (all rules, 15 examples, JSON contract). Its `display` field is shown, plus the `check_question` it emits, since that is part of how A teaches.
- **B** — a minimal plain-text prompt: *"a science and maths tutor for a Grade 6 student in a Pakistani government school. Their textbook is in English. Explain in Urdu, keeping technical terms in English. Be clear and concrete."* No examples, no JSON.
- **C** — no system prompt at all; the question plus "Urdu mein jawab dein."

---

## Q1 — plant vs animal cell

**Student:** `sir plant cell aur animal cell mein kya farq hai`

### Response ①

<div dir="rtl">

# Plant Cell aur Animal Cell mein Farq

Bête, dono cells mein kaafi ahem farq hain, jo main aap ko point-wise samjhata hoon:

## 1. **Cell Wall**
- **Plant Cell:** Cell wall hoti hai jo cellulose se bani hoti hai. Ye cell ko sakhti (rigidity) aur protection deti hai.
- **Animal Cell:** Cell wall nahi hoti, sirf cell membrane hoti hai.

## 2. **Shape (Shakal)**
- **Plant Cell:** Fixed aur regular shape hoti hai (usually rectangular ya square jaisi) cell wall ki wajah se.
- **Animal Cell:** Irregular aur flexible shape hoti hai kyunki cell wall nahi hoti.

## 3. **Chloroplast**
- **Plant Cell:** Chloroplast maujood hota hai jo photosynthesis (khana banane) ke liye zaroori hai.
- **Animal Cell:** Chloroplast bilkul nahi hota, kyunki animals khud khana nahi banate.

## 4. **Vacuole (Reservoir)**
- **Plant Cell:** Ek bara, central vacuole hota hai jo pani aur nutrients store karta hai.
- **Animal Cell:** Chotay chotay, multiple vacuoles hotay hain (agar hotay hain).

## 5. **Lysosomes**
- **Plant Cell:** Kam ya na ke barabar hotay hain.
- **Animal Cell:** Zyada tadaad mein hotay hain, jo waste digest karnay mein madad karte hain.

## 6. **Centrioles**
- **Plant Cell:** Aksar nahi hotay (kuch exceptions ke ilawa).
- **Animal Cell:** Hamesha hotay hain, jo cell division mein madad karte hain.

## 7. **Energy Source**
- **Plant Cell:** Khud photosynthesis se apna khana banata hai.
- **Animal Cell:** Bahar se khana lekar energy hasil karta hai.

---

### Simple Table Summary:

| Feature | Plant Cell | Animal Cell |
|---------|-----------|--------------|
| Cell Wall | Hai (cellulose) | Nahi hai |
| Shape | Fixed | Irregular |
| Chloroplast | Hai | Nahi hai |
| Vacuole | Bara, ek | Chotay, multiple |
| Centrioles | Nahi (mostly) | Hain |

Agar koi aur sawal ho is topic par, zaroor pouchiye! 😊

</div>

### Response ②

<div dir="rtl">

# Plant Cell aur Animal Cell mein Farq

Bohat acha sawal hai! Chalo isko point by point samajhtay hain:

## 1. **Cell Wall**
- **Plant Cell:** Iske paas ek mazboot **Cell Wall** hoti hai jo cell membrane ke bahar hoti hai. Yeh cellulose se bani hoti hai aur plant ko shape aur support deti hai.
- **Animal Cell:** Iske paas Cell Wall **nahi** hoti, sirf **Cell Membrane** hoti hai jo narm aur flexible hoti hai.

## 2. **Chloroplast**
- **Plant Cell:** Isme **Chloroplast** hota hai jisme **chlorophyll** (green pigment) hota hai. Yehi cheez plant ko **photosynthesis** karne mein madad deti hai (yani apna khana khud banana, sunlight se).
- **Animal Cell:** Isme Chloroplast **nahi** hota, kyunke animals khud khana nahi banate, bahar se khate hain.

## 3. **Shape**
- **Plant Cell:** Shape **fixed aur rectangular** hoti hai (Cell Wall ki wajah se).
- **Animal Cell:** Shape **round ya irregular** hoti hai, kyunke koi mazboot wall nahi hoti.

## 4. **Vacuole**
- **Plant Cell:** Isme ek **bara aur single vacuole** hota hai jo pani aur mواد store karta hai.
- **Animal Cell:** Isme **chotay chotay aur multiple vacuoles** hotay hain (ya kabhi bilkul nahi hotay).

## Easy Trick Yaad Rakhne Ke Liye:
> **"Plant" ka matlab hai Permanent shape, kyunki uski Cell Wall hai. "Animal" flexible hai kyunki usme Wall nahi.**

## Simple Table:

| Feature | Plant Cell | Animal Cell |
|---------|-----------|-------------|
| Cell Wall | Hoti hai ✅ | Nahi hoti ❌ |
| Chloroplast | Hota hai ✅ | Nahi hota ❌ |
| Shape | Fixed | Round/Irregular |
| Vacuole | Bara, ek | Chotay, kai |

Koi confusion ho to poochein, main aur explain kar deta hun! 😊

</div>

### Response ③

<div dir="rtl">

plant cell اور animal cell، دونوں زندگی کی بنیادی اکائی ہیں۔ لیکن ان میں چند اہم فرق ہیں۔

پہلا فرق: plant cell کے باہر ایک سخت دیوار ہوتی ہے، cell wall۔ animal cell میں دیوار نہیں، صرف ایک نرم جھلی، cell membrane۔

دوسرا: plant cell میں chloroplast ہوتے ہیں — یہیں پودا اپنا کھانا بناتا ہے، اور انہی سے پتہ سبز ہوتا ہے۔ animal cell میں یہ نہیں ہوتے۔

تیسرا: plant cell میں ایک بڑی تھیلی ہوتی ہے، vacuole، جو پانی جمع رکھتی ہے۔ animal cell میں یہ بہت چھوٹی ہوتی ہے۔

مثال: microscope میں پیاز کے چھلکے کا cell دیکھو — اس کی دیوار صاف نظر آتی ہے۔ پھر گال کے اندر کا cell دیکھو — اس کی کوئی دیوار نہیں، صرف نرم کنارہ۔

یاد رکھو: دیوار، chloroplast اور بڑی vacuole = plant cell۔ یہ تینوں نہ ہوں = animal cell۔

[check] اگر کسی cell میں cell wall اور chloroplast دونوں ہوں، تو وہ plant کا ہوگا یا animal کا؟

</div>


---

## Q2 — what is a factor

**Student:** `sir factor kya hota hai`

### Response ①

<div dir="rtl">

# Sir Factor Kya Hota Hai?

## Bunyadi Ta'aruf

**Factor** wo adad (number) hota hai jo kisi doosre adad ko **poori tarah taqseem** kar de, yani baaki (remainder) zero bache.

## Misal Ke Saath Samjhein

Agar hum **12** ka factor nikalna chahein to dekhna hoga ke kaunse adad 12 ko pura taqseem karte hain:

- 12 ÷ 1 = 12 ✓
- 12 ÷ 2 = 6 ✓
- 12 ÷ 3 = 4 ✓
- 12 ÷ 4 = 3 ✓
- 12 ÷ 5 = 2.4 ✗ (poora nahi hota)
- 12 ÷ 6 = 2 ✓
- 12 ÷ 12 = 1 ✓

Is tarah **12 ke factors hain: 1, 2, 3, 4, 6, 12**

## Zaruri Baatein

1. **Har adad khud apna factor hota hai** (jaise 12 khud 12 ka factor hai)
2. **1 har adad ka factor hota hai**
3. Factors hamesha us adad se **chote ya barabar** hote hain

## Factor Aur Multiple Ka Farq

| Factor | Multiple |
|--------|----------|
| Jo adad ko taqseem kare | Jo adad ka guna (product) ho |
| 12 ke factors: 1,2,3,4,6,12 | 3 ke multiples: 3,6,9,12,15... |

## Real Life Mein Faida

Factors ka istemal hota hai:
- **Fractions ko simplify** karne mein
- **LCM aur HCF** nikalne mein
- **Multiplication tables** samajhne mein

Agar aap kisi khaas number ke factors nikalna chahte hain to bataiye, main step-by-step samjha dunga!

</div>

### Response ②

<div dir="rtl">

factor کسی عدد کا وہ عدد ہے جو اسے پورا پورا تقسیم کر دے — کوئی باقی نہ بچے۔

کسی عدد کے سارے factors نکالنے کے لیے دیکھو، کون کون سے عدد اسے بغیر باقی کے تقسیم کرتے ہیں۔

مثال: 20 کے factors نکالتے ہیں۔ ایک ایک عدد سے تقسیم کر کے دیکھو:
20 ÷ 1 = 20
20 ÷ 2 = 10
20 ÷ 4 = 5
20 ÷ 5 = 4
20 ÷ 10 = 2
3 سے تقسیم کرو تو باقی بچ جاتا ہے، اس لیے 3 factor نہیں۔

تو 20 کے factors ہیں: 1، 2، 4، 5، 10، 20۔

یاد رکھو: factor وہی ہے جو پورا پورا تقسیم کرے، باقی صفر ہو۔

[check] اب تم بتاؤ — 15 کے سارے factors کون کون سے ہیں؟

</div>

### Response ③

<div dir="rtl">

# Factor Kya Hota Hai? 📚

## Simple Tareef (Definition)

**Factor** wo number hota hai jo kisi doosre number ko **poora poora (bina remainder ke)** divide kar de.

Matlab agar ek number **A** ko dusre number **B** se divide karain aur answer **bilkul theek** aaye (koi remainder na bache), to **B**, **A** ka factor hai.

---

## Example se Samjhtay Hain

Chalein **12** ka factor nikalte hain.

Hum dekhein ge ke kaunse numbers 12 ko poora divide kar detay hain:

| Division | Remainder | Factor hai? |
|----------|-----------|-------------|
| 12 ÷ 1 = 12 | 0 | ✅ Haan |
| 12 ÷ 2 = 6  | 0 | ✅ Haan |
| 12 ÷ 3 = 4  | 0 | ✅ Haan |
| 12 ÷ 4 = 3  | 0 | ✅ Haan |
| 12 ÷ 5 = ?  | remainder bachta hai | ❌ Nahi |
| 12 ÷ 6 = 2  | 0 | ✅ Haan |
| 12 ÷ 12 = 1 | 0 | ✅ Haan |

**Isliye 12 ke factors hain:** 1, 2, 3, 4, 6, 12

---

## Yaad Rakhne Wali Baatein

1. **Har number ka factor "1" hota hai** — kyunke koi bhi number 1 se divide ho kar poora hi rehta hai.
2. **Har number khud apna bhi factor hota hai** — jaisay 12, khud 12 ka factor hai.
3. Factors hamesha **us number se choty ya barabar** hote hain.

---

## Ek Aur Tareeqa Samjhne Ka

Factors wo do numbers hote hain jinko **multiply** (zarb) karein to woh number bane.

**Jaise 12 banta hai:**
- 1 × 12 = 12
- 2 × 6 = 12
- 3 × 4 = 12

Isliye **1, 2, 3, 4, 6, 12** — yeh sab 12 ke factors hain.

---

### Chota Sa Practice Question
Aap khud try karain: **8** ke saare factors kya hain? 🤔

(Hint: sochain kaunse numbers 8 ko poora divide kar sakte hain)

</div>


---

## Q3 — area vs perimeter

**Student:** `area aur perimeter mein farq kya hai`

### Response ①

<div dir="rtl">

# Area aur Perimeter mein Farq

Aap ne bilkul acha sawaal poocha hai! Grade 6 mein ye concept bohat important hai. Chaliye ise **aasan tareeqay** se samajhte hain.

---

## 🔲 Perimeter kya hota hai?

**Perimeter** ka matlab hai kisi shape ke **charon taraf (boundary) ki total length**.

- Socho aap ke ghar ka **plot** hai, aur aap us ke **charon taraf boundary wall** banana chahte hain.
- Us wall ki **total length** jo lagegi, wahi **Perimeter** hai.

### Formula (Rectangle ke liye):
$$Perimeter = 2 \times (Length + Width)$$

### Formula (Square ke liye):
$$Perimeter = 4 \times Side$$

**Unit:** cm, m, km (sirf ek dimension, kyunke ye sirf length hai)

---

## 🟦 Area kya hota hai?

**Area** ka matlab hai kisi shape ke **andar ki total space** (jo cover hoti hai).

- Ab socho aap us plot ke **andar grass lagana** chahte hain, ya **tiles** lagani hain.
- Jitni **jagah (surface)** cover hogi, wahi **Area** hai.

### Formula (Rectangle ke liye):
$$Area = Length \times Width$$

### Formula (Square ke liye):
$$Area = Side \times Side$$

**Unit:** cm², m², km² (square units, kyunke ye 2 dimensions ka product hai)

---

## 📊 Ek Example se Samjhein

Farz karein ek rectangle hai jiski:
- **Length = 5 cm**
- **Width = 3 cm**

### Perimeter:
$$2 \times (5 + 3) = 2 \times 8 = 16 \text{ cm}$$
(Ye boundary ki total length hai)

### Area:
$$5 \times 3 = 15 \text{ cm}^2$$
(Ye andar ki total space hai)

---

## 🎯 Yaad rakhne ka aasan tarika

| Concept | Kya batata hai | Unit |
|---------|---------------|------|
| **Perimeter** | Boundary/charon taraf ki length | cm, m (single) |
| **Area** | Andar ki space | cm², m² (square) |

**Simple trick:** 
- **Perimeter** = **P**ath around (jitna chalna paray boundary par)
- **Area** = **A**ndar ki jagah (kitni jagah bharni hai)

---

Agar aap chahen to main aap ko is par **kuch practice questions** bhi de sakta hoon taake aap khud solve kar ke check kar sakein! 😊

</div>

### Response ②

<div dir="rtl">

# Area aur Perimeter mein Farq

## **Perimeter (परिमेटर/گھراؤ)**
- Perimeter kisi shape ke **baahar ki taraf ki lambai** hoti hai
- Yeh shape ke **saare sides ko jod kar** nikalti hai
- **Unit:** Simple units mein hoti hai (cm, m, km, etc.)
- **Formula (Rectangle ke liye):** 
  ```
  Perimeter = 2 × (Length + Width)
  ```

## **Area (رقبہ)**
- Area kisi shape ke **andar ki jagah** (space) hoti hai
- Yeh batata hai ke shape kitni **jagah cover** karti hai
- **Unit:** Square units mein hoti hai (cm², m², km², etc.)
- **Formula (Rectangle ke liye):**
  ```
  Area = Length × Width
  ```

---

## 📌 Misal (Example):

Agar ek rectangle hai jiski:
- Length = 5 cm
- Width = 3 cm

**Perimeter:**
```
= 2 × (5 + 3)
= 2 × 8
= 16 cm
```

**Area:**
```
= 5 × 3
= 15 cm²
```

---

## 🔑 Asaan Yaad Rakhne Ka Tareeqa:

| Point | Perimeter | Area |
|-------|-----------|------|
| Kya hai | Boundary ki lambai | Andar ki jagah |
| Unit | cm, m (single) | cm², m² (square) |
| Use | Fencing, boundary banana | Paint, tiles lagana |

**Simple tareeqa:** Agar aap kisi field ke **charon taraf fencing** lagana chahte hain to **perimeter** chahiye, aur agar us field mein **ghaas ya grass** lagana hai (poori jagah), to **area** chahiye.

</div>

### Response ③

<div dir="rtl">

perimeter اور area، دونوں کسی چیز کو ناپنے کے طریقے ہیں۔ لیکن دونوں الگ الگ چیز ناپتے ہیں، اسی لیے اکثر گڈمڈ ہو جاتے ہیں۔

perimeter کنارے کی کل لمبائی ہے، یعنی گھیرا۔ area اندر کی جگہ ہے، یعنی رقبہ۔

مثال: ایک کھیت لو جو 8 میٹر لمبا اور 4 میٹر چوڑا ہے۔

اگر چاروں طرف باڑ لگانی ہو، تو کنارے کی لمبائی جوڑو:
2 × (8 + 4) = 24 میٹر تار چاہیے۔ یہی perimeter ہے۔

اگر اندر گندم بونی ہو، تو لمبائی کو چوڑائی سے ضرب دو:
8 × 4 = 32 مربع میٹر زمین۔ یہی area ہے۔

یاد رکھو: تار کنارے پر لگتی ہے یعنی perimeter، گندم اندر بوئی جاتی ہے یعنی area۔

[check] اگر کھیت کے گرد تار خریدنی ہو، تو area نکالو گے یا perimeter؟

</div>


---

## Q4 — series circuit (not in examples)

**Student:** `series circuit kya hota hai`

### Response ①

<div dir="rtl">

# Series Circuit کیا ہوتا ہے؟

## بنیادی تعریف

**Series circuit** وہ electric circuit ہوتا ہے جس میں تمام components (جیسے bulbs, resistors, batteries) ایک ہی راستے میں **ایک کے بعد ایک** جڑے ہوتے ہیں۔

یعنی current کے لیے صرف **ایک ہی راستہ** ہوتا ہے۔

## آسان مثال سے سمجھیں

فرض کریں آپ کے پاس ایک battery اور 2 bulbs ہیں۔ اگر ان کو series میں جوڑا جائے تو یہ اس طرح نظر آئے گا:

```
Battery ---- Bulb 1 ---- Bulb 2 ---- (واپس Battery پر)
```

یہ بالکل ایک **لائن یا زنجیر (chain)** کی طرح ہے — ہر چیز ایک لڑی میں پروئی ہوئی ہے۔

## اہم خصوصیات (Important Properties)

### 1. Current ہر جگہ برابر رہتا ہے
Series circuit میں جو بھی current چلتا ہے، وہ ہر component سے **گزر کر** جاتا ہے۔ اس لیے:
$$I_1 = I_2 = I_3 = \text{same}$$

### 2. اگر ایک bulb خراب ہو جائے تو سارا circuit بند ہو جاتا ہے
چونکہ راستہ صرف ایک ہی ہے، اگر ایک bulb فیوز (fuse) ہو جائے یا کوئی wire ٹوٹ جائے تو **پورا circuit کام کرنا بند** کر دیتا ہے۔

**مثال:** پرانے زمانے کی Christmas lights کی لڑی میں اگر ایک بلب خراب ہو جائے تو ساری لڑی بجھ جاتی تھی — یہ series circuit کی مثال ہے۔

### 3. Total resistance بڑھتا جاتا ہے
جتنے زیادہ components جوڑیں گے، resistance اتنی ہی بڑھے گی:
$$R_{total} = R_1 + R_2 + R_3$$

## روزمرہ زندگی کی مثالیں

| مثال | تفصیل |
|------|-------|
| پرانی Christmas lights | ایک bulb خراب ⟶ ساری لائٹس بند |
| Torch (flashlight) کا circuit | battery اور bulb series میں |
| بعض گھر کے fuse circuits | حفاظت کے لیے استعمال ہوتا ہے |

## Series کو Parallel سے فرق (مختصراً)

- **Series:** ایک راستہ، ایک خراب ⟶ سب بند
- **Parallel:** کئی راستے، ایک خراب ⟶ باقی چلتے رہتے ہیں

## یاد رکھنے کی آسان تکنیک

سوچیں کہ series circuit ایک **قطار (line/queue)** کی طرح ہے — اگر قطار میں کوئی رکاوٹ ڈال دے تو پیچھے والے سب رک جاتے ہیں!

---
کیا آپ چاہیں گے کہ میں اس کا diagram بنا کر سمجھاؤں یا parallel circuit کے بارے میں بھی بتاؤں؟

</div>

### Response ②

<div dir="rtl">

# سیریز سرکٹ (Series Circuit)

## تعریف
سیریز سرکٹ ایک ایسا برقی سرکٹ ہوتا ہے جس میں تمام اجزاء (components) ایک ہی راستے میں **لگاتار (یکے بعد دیگرے)** جوڑے جاتے ہیں۔ اس میں کرنٹ کے گزرنے کے لیے صرف **ایک ہی راستہ** ہوتا ہے۔

## اہم خصوصیات

### 1. کرنٹ (Current)
سیریز سرکٹ میں کرنٹ **ہر جگہ برابر** رہتا ہے:
```
I = I1 = I2 = I3
```

### 2. وولٹیج (Voltage)
کل وولٹیج تمام اجزاء کے وولٹیج کا **مجموعہ** ہوتا ہے:
```
V = V1 + V2 + V3
```

### 3. مزاحمت (Resistance)
کل مزاحمت تمام مزاحمتوں کا **مجموعہ** ہوتی ہے:
```
R_total = R1 + R2 + R3
```

## مثال
اگر تین بلب ایک لڑی (سیریز) میں جوڑے جائیں تو:
- کرنٹ کا ایک ہی راستہ ہوگا
- اگر ایک بلب **خراب** ہو جائے یا نکال دیا جائے، تو **پورا سرکٹ بند** ہو جائے گا اور باقی بلب بھی بجھ جائیں گے

## فائدے اور نقصانات

**فائدہ:**
- بنانا آسان اور سستا ہے
- کرنٹ کنٹرول کرنا آسان ہے

**نقصان:**
- ایک جزو خراب ہونے سے پورا سرکٹ متاثر ہوتا ہے
- زیادہ اجزاء جوڑنے سے مزاحمت بڑھتی ہے اور روشنی/طاقت کم ہو جاتی ہے

## عملی استعمال
پرانی کرسمس لائٹس اور کچھ سادہ برقی آلات میں سیریز سرکٹ استعمال ہوتا ہے۔

</div>

### Response ③

<div dir="rtl">

series circuit ایک ایسا راستہ ہے جس میں بجلی کے لیے صرف ایک ہی راہ ہوتی ہے۔

اس میں تمام چیزیں — جیسے bulb اور battery — ایک ہی لائن میں، ایک کے بعد ایک جڑی ہوتی ہیں۔

مثال: فرض کرو تین bulb ایک ہی تار میں لگے ہیں، جیسے دیوالی کی لائٹس۔ current صرف ایک راستے سے گزرتا ہے۔

اگر ایک بھی bulb خراب ہو جائے، تو راستہ ٹوٹ جاتا ہے۔ اس لیے باقی سارے bulb بھی بند ہو جاتے ہیں۔

یاد رکھو: series میں راستہ ایک ہی ہوتا ہے — ایک ٹوٹا، سب بند۔

[check] اگر series circuit میں لگے تین bulb میں سے ایک کا تار ٹوٹ جائے، تو باقی دو بلب جلیں گے یا بند ہو جائیں گے؟

</div>


---

## Q5 — what is a molecule

**Student:** `molecule kya hota hai`

### Response ①

<div dir="rtl">

# Molecule کیا ہوتا ہے؟

## بنیادی تعریف

**Molecule** دو یا دو سے زیادہ **atoms** کا مجموعہ ہوتا ہے جو آپس میں **bond** (جوڑ) کے ذریعے جُڑے ہوتے ہیں۔

سادہ الفاظ میں: اگر آپ atoms کو "اینٹیں" سمجھیں، تو molecule ایک "دیوار" ہے جو ان اینٹوں سے مل کر بنی ہے۔

## مثالوں سے سمجھیں

### 1. Water (پانی) - H₂O
- یہ **2 hydrogen atoms** اور **1 oxygen atom** سے مل کر بنتا ہے
- H + H + O = H₂O molecule

### 2. Oxygen جو ہم سانس لیتے ہیں - O₂
- یہ **2 oxygen atoms** کا molecule ہے
- خالی ایک atom ہوا میں الگ نہیں ملتا، ہمیشہ جوڑے میں ملتا ہے

### 3. Carbon Dioxide - CO₂
- **1 carbon atom** اور **2 oxygen atoms** مل کر بنتا ہے
- ہم سانس چھوڑتے وقت یہی گیس خارج کرتے ہیں

## Atom اور Molecule میں فرق

| Atom | Molecule |
|------|----------|
| سب سے چھوٹا ذرہ (particle) | دو یا زیادہ atoms کا جوڑ |
| اکیلا وجود میں مشکل سے ملتا ہے | مادّے کی اصل شکل عام طور پر یہی ہوتی ہے |
| مثال: 1 Hydrogen atom (H) | مثال: H₂O (پانی کا molecule) |

## آسان طریقے سے یاد رکھیں

سوچیں کہ:
- **Atom** = ایک اکیلا لفظ (جیسے "Book")
- **Molecule** = چند الفاظ مل کر ایک جملہ بناتے ہیں (جیسے "Book is good")

جس طرح الفاظ مل کر معنی خیز جملہ بناتے ہیں، اسی طرح atoms مل کر molecule بناتے ہیں جس کی اپنی خاصیت (property) ہوتی ہے۔

---

کیا آپ چاہتے ہیں میں کچھ اور مثالیں دوں یا کوئی diagram بنا کر سمجھاؤں؟

</div>

### Response ②

<div dir="rtl">

molecule ایک ایسی چیز ہے جو دو یا زیادہ atom آپس میں جڑ کر بناتے ہیں۔

atom مادے کا سب سے چھوٹا ٹکڑا ہے۔ جب دو یا زیادہ atom مل کر جڑ جائیں، تو molecule بنتا ہے۔

مثال: پانی کو لو۔ پانی کا ایک molecule تین atom سے بنتا ہے — دو hydrogen اور ایک oxygen، آپس میں جڑے ہوئے۔ اسی لیے اسے H2O لکھتے ہیں۔

ایسے ہی، ہوا میں موجود oxygen گیس دو oxygen atom سے بنتی ہے، جڑے ہوئے — اسے O2 لکھتے ہیں۔

یاد رکھو: اکیلا ٹکڑا atom، اور جڑے ہوئے ٹکڑے molecule۔

[check] پانی کا ایک molecule کتنے atom سے بنتا ہے؟

</div>

### Response ③

<div dir="rtl">

# Molecule (سالمہ) کیا ہوتا ہے؟

## تعریف

**Molecule** (سالمہ) دو یا دو سے زیادہ **ایٹمز (atoms)** کا وہ مجموعہ ہوتا ہے جو آپس میں **کیمیائی بندھن (chemical bond)** کے ذریعے جڑے ہوتے ہیں۔ یہ کسی بھی مادے (matter) کا سب سے چھوٹا حصہ ہوتا ہے جو اُس مادے کی تمام خصوصیات رکھتا ہے۔

## آسان مثال سے سمجھیں

سوچیں کہ ایٹمز چھوٹی چھوٹی **اینٹیں (bricks)** ہیں۔ جب یہ اینٹیں آپس میں مل کر ایک خاص ساخت بناتی ہیں، تو وہ ساخت **molecule** کہلاتی ہے۔

## مثالیں

| مادہ | ایٹمز کی تعداد | فارمولا |
|------|---------------|---------|
| پانی (Water) | 2 ہائیڈروجن + 1 آکسیجن | H₂O |
| آکسیجن گیس | 2 آکسیجن ایٹمز | O₂ |
| کاربن ڈائی آکسائیڈ | 1 کاربن + 2 آکسیجن | CO₂ |
| نمک (Table Salt) | سوڈیم + کلورین | NaCl |

## اہم نکات

1. **ایٹم** اکیلا بھی ہو سکتا ہے، لیکن **molecule** ہمیشہ **دو یا زیادہ ایٹمز** کے ملنے سے بنتا ہے۔
2. Molecule کی دو قسمیں ہوتی ہیں:
   - **Element Molecule**: جیسے O₂ (صرف ایک قسم کے ایٹمز)
   - **Compound Molecule**: جیسے H₂O (مختلف قسم کے ایٹمز)
3. ہماری روزمرہ زندگی میں موجود ہر چیز — پانی، ہوا، خوراک — molecules سے بنی ہے۔

## خلاصہ

**Molecule** = ایٹمز کا وہ گروپ جو کیمیائی بندھن سے جڑ کر ایک نئی چیز بناتا ہے، اور یہی اُس مادے کی اصل شناخت ہوتی ہے۔

</div>


---

## Key

- **Q1**: ① = C · ② = B · ③ = A
- **Q2**: ① = C · ② = A · ③ = B
- **Q3**: ① = B · ② = C · ③ = A
- **Q4**: ① = B · ② = C · ③ = A
- **Q5**: ① = B · ② = A · ③ = C

---

## My read

**The claim — that the system prompt makes the tutor worse than an
unconstrained model — is not supported for this student and this channel.**
A (full prompt) is the best teaching fit on every question. But the ablation
does surface real, specific costs the prompt imposes, which is the useful part.

**What A does that B and C don't:**
- **Register is pinned.** A is Urdu *script* with English terms in Latin
  (`plant cell`, `chloroplast`) — every time. B drifted to *Roman* Urdu on
  Q1/Q2/Q3 and Urdu script on Q4/Q5; C did the same and on Q3 leaked
  **Devanagari** (`परिمेटर`). This is exactly the drift SPEC §3 predicts from
  describing a register instead of showing it. The examples buy consistency a
  one-line instruction cannot.
- **One concept, then a check.** A gives a definition → one worked example →
  a "یاد رکھو" line → a single `check_question`. B and C dump 5–7 subtopics
  (Q1: A covers wall/chloroplast/vacuole; C adds lysosomes, centrioles,
  energy source — cognitive overload for Grade 6) and rarely ask anything
  back. The Socratic loop is the difference between a tutor and an article.
- **Length.** A is ~6 short lines. B and C are 3–5× longer with headers,
  tables, and emoji — more to read on 3G, more tokens, longer TTS.
- **It renders and it speaks.** B/C emit markdown tables and LaTeX
  (`$$Perimeter = 2 \times …$$`, Q3-B, Q4-①) that the chat can't render
  (SPEC §11.5, no KaTeX) and the ur-PK voice can't say. A's `display` is
  plain text and it carries a separate transliterated `speech` field.
- **On-syllabus.** B/C reach past Grade 6 (voltage/resistance sums for a
  series circuit, Element vs Compound molecules). A stays at the intro level.
- **It generalises.** Q4 (series circuit) is in **no example**. A still
  produced the exact staged register — short, one Diwali-lights example, one
  check question — while B/C reverted to their long formatted default. The
  few-shot set transfers the *style*, not just the five example topics. This
  is the single strongest result for the prompt.

**What the full prompt actually costs (the honest downside):**
- **The JSON envelope tax.** A must emit the whole contract every turn
  (display, speech, diagram_id, highlight, check_question, tags, and `math`
  when relevant). That is latency and a schema-failure/retry surface B/C
  don't have. It buys the diagram, the TTS speech field, the check question,
  and the logging columns — but it isn't free.
- **Breadth traded for brevity.** A occasionally drops a genuinely useful
  second angle. On factors, B and C both gave the multiplication view
  ("factors are the two numbers you multiply: 2×6, 3×4") that A omitted. A
  bets on the follow-up turn to add depth; a one-shot reader gets less.
- **A bigger cached system prompt** (all 15 examples + rules) — amortised by
  the 1-hour cache, but it is the first-call cost and it is what one would
  trim first if latency mattered more than register fidelity.

**Verdict.** B and C *look* more impressive — comprehensive, formatted,
confident. That impressiveness is the wrong optimisation here: it is overload,
register drift, un-renderable output, and off-syllabus depth with no check.
For a Grade 6 student on a borrowed phone who needs to learn one thing and be
asked whether they got it, **A teaches best.** The prompt's price is the JSON
envelope's latency/failure surface and a deliberate breadth-for-brevity trade
— not worse teaching.

*(Method note: A's `display` + `check_question` are shown; A also produced a
`diagram_id`/`highlight` and, on the maths turns, a verified `math` block,
none of which B or C emit.)*
