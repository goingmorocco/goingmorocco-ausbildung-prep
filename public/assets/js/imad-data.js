/* Content for "Writing for Imad" (writing-imad.html).
 * Steps are played in order: word lists (same prefix / suffix) and, after every
 * two lists, a full paragraph that re-uses those words. Add or edit steps here;
 * nothing else needs to change. Spelling is American English.
 *
 * list : { type:'list', id, title, kind:'prefix'|'suffix', mark, hint, words:[[word, arabic], ...] }
 * para : { type:'para', id, title, text, ar }
 */
window.IMAD_STEPS = [
  { type: 'list', id: 'L1', title: 'un-', kind: 'prefix', mark: 'un', hint: 'عكس الكلمة / ليس: un + happy = unhappy', words: [
    ['unhappy', 'تعيس / غير سعيد'], ['unfair', 'غير عادل'], ['unlucky', 'سيّئ الحظ'], ['unable', 'غير قادر'],
    ['unknown', 'مجهول'], ['unusual', 'غير معتاد'], ['unclear', 'غير واضح'], ['unsafe', 'غير آمن'] ] },
  { type: 'list', id: 'L2', title: 're-', kind: 'prefix', mark: 're', hint: 'مرة أخرى: re + write = rewrite', words: [
    ['repeat', 'يكرّر'], ['return', 'يعود / يُرجع'], ['rewrite', 'يعيد الكتابة'], ['replay', 'يعيد التشغيل'],
    ['rebuild', 'يعيد البناء'], ['recycle', 'يعيد التدوير'], ['review', 'يراجع'], ['refill', 'يعيد الملء'] ] },
  { type: 'para', id: 'P1', title: 'فقرة 1', text:
    'Monday is often an unlucky day for me. I am unable to find my keys, and the weather is unusual for April. ' +
    'I feel unhappy, so I repeat my plan and start again. I rewrite my list, review my work, and return home early. ' +
    'Tomorrow will be a better day.',
    ar: 'يوم الاثنين غالبًا يوم سيّئ الحظ بالنسبة لي. لا أستطيع العثور على مفاتيحي، والطقس غير معتاد في أبريل. أشعر بالحزن، فأكرّر خطتي وأبدأ من جديد. أعيد كتابة قائمتي وأراجع عملي وأعود إلى البيت مبكرًا. غدًا سيكون يومًا أفضل.' },

  { type: 'list', id: 'L3', title: 'dis-', kind: 'prefix', mark: 'dis', hint: 'عكس / ضد: dis + agree = disagree', words: [
    ['disagree', 'يختلف / لا يوافق'], ['disappear', 'يختفي'], ['dislike', 'لا يحب / يكره'], ['discover', 'يكتشف'],
    ['disconnect', 'يفصل / يقطع الاتصال'], ['dishonest', 'غير أمين'], ['disorder', 'فوضى / اضطراب'], ['disappoint', 'يخيّب الأمل'] ] },
  { type: 'list', id: 'L4', title: 'mis-', kind: 'prefix', mark: 'mis', hint: 'خطأ / بشكل سيّئ: mis + read = misread', words: [
    ['mistake', 'خطأ'], ['misunderstand', 'يسيء الفهم'], ['mislead', 'يضلّل'], ['misuse', 'يسيء الاستخدام'],
    ['misspell', 'يخطئ في التهجئة'], ['misplace', 'يضع في غير مكانه'], ['misread', 'يقرأ خطأً'], ['mistrust', 'عدم الثقة'] ] },
  { type: 'para', id: 'P2', title: 'فقرة 2', text:
    'My brother and I often disagree about small things. Yesterday, I made a mistake and misread his message. ' +
    'I misunderstand him sometimes, and he misspells many words when he writes fast. ' +
    'I dislike arguments, so I try to discover the real problem. Then the anger will disappear, and we smile again.',
    ar: 'أنا وأخي نختلف كثيرًا في أمور صغيرة. بالأمس ارتكبت خطأ وقرأت رسالته قراءة خاطئة. أسيء فهمه أحيانًا، وهو يخطئ في كتابة كلمات كثيرة عندما يكتب بسرعة. لا أحب الجدال، لذلك أحاول اكتشاف المشكلة الحقيقية. بعدها يختفي الغضب ونبتسم من جديد.' },

  { type: 'list', id: 'L5', title: '-tion', kind: 'suffix', mark: 'tion', hint: 'تنتهي بها أسماء كثيرة: educate → education', words: [
    ['action', 'فعل / إجراء'], ['station', 'محطة'], ['vacation', 'عطلة'], ['question', 'سؤال'],
    ['education', 'تعليم'], ['information', 'معلومات'], ['invitation', 'دعوة'], ['collection', 'مجموعة'] ] },
  { type: 'list', id: 'L6', title: '-ment', kind: 'suffix', mark: 'ment', hint: 'تحوّل الفعل إلى اسم: pay → payment', words: [
    ['government', 'حكومة'], ['apartment', 'شقة'], ['payment', 'دفع'], ['agreement', 'اتفاق'],
    ['movement', 'حركة'], ['statement', 'بيان / تصريح'], ['treatment', 'علاج'], ['equipment', 'معدات'] ] },
  { type: 'para', id: 'P3', title: 'فقرة 3', text:
    'Last summer, my family took a vacation in Spain. We booked an apartment near the beach, and the payment was easy. ' +
    'Before the trip, I had many questions, so I read the information on the website. ' +
    'A friend sent us an invitation to a party, and we said yes with great pleasure. Our agreement was simple: no work, only fun.',
    ar: 'في الصيف الماضي قضت عائلتي عطلة في إسبانيا. حجزنا شقة قرب الشاطئ وكان الدفع سهلًا. قبل الرحلة كانت عندي أسئلة كثيرة فقرأت المعلومات على الموقع. أرسل لنا صديق دعوة إلى حفلة فقبلناها بسرور كبير. كان اتفاقنا بسيطًا: لا عمل، فقط متعة.' },

  { type: 'list', id: 'L7', title: '-ness', kind: 'suffix', mark: 'ness', hint: 'تحوّل الصفة إلى اسم: kind → kindness', words: [
    ['happiness', 'سعادة'], ['kindness', 'لطف'], ['sadness', 'حزن'], ['darkness', 'ظلام'],
    ['illness', 'مرض'], ['weakness', 'ضعف'], ['fitness', 'لياقة'], ['loneliness', 'وحدة'] ] },
  { type: 'list', id: 'L8', title: '-ful', kind: 'suffix', mark: 'ful', hint: 'مليء بـ: help + ful = helpful (ful بلام واحدة)', words: [
    ['helpful', 'مفيد / متعاون'], ['careful', 'حذر'], ['beautiful', 'جميل'], ['colorful', 'ملوّن'],
    ['successful', 'ناجح'], ['thankful', 'شاكر'], ['peaceful', 'هادئ / مسالم'], ['wonderful', 'رائع'] ] },
  { type: 'para', id: 'P4', title: 'فقرة 4', text:
    'My neighbor is an old lady with a lot of kindness. She lives alone, but she never shows her sadness or loneliness. ' +
    'Her garden is beautiful and peaceful. When I visit her, I am always careful with the flowers, and she is thankful for my help. ' +
    'Her smile gives me real happiness, and talking to her is very helpful for my English.',
    ar: 'جارتي سيدة مسنّة تتمتع بكثير من اللطف. تعيش وحدها لكنها لا تُظهر أبدًا حزنها أو وحدتها. حديقتها جميلة وهادئة. حين أزورها أكون دائمًا حذرًا مع الأزهار وهي شاكرة لمساعدتي. ابتسامتها تمنحني سعادة حقيقية والحديث معها مفيد جدًا لإنجليزيتي.' },

  { type: 'list', id: 'L9', title: '-less', kind: 'suffix', mark: 'less', hint: 'بدون: care + less = careless', words: [
    ['homeless', 'بلا مأوى'], ['careless', 'مهمل'], ['useless', 'عديم الفائدة'], ['hopeless', 'ميؤوس منه'],
    ['fearless', 'شجاع / لا يخاف'], ['harmless', 'غير مؤذٍ'], ['endless', 'لا ينتهي'], ['priceless', 'لا يُقدَّر بثمن'] ] },
  { type: 'list', id: 'L10', title: '-able / -ible', kind: 'suffix', mark: 'able|ible', hint: 'يمكن أن / قابل لـ — انتبه: able أم ible', words: [
    ['comfortable', 'مريح'], ['reliable', 'موثوق'], ['possible', 'ممكن'], ['terrible', 'فظيع'],
    ['valuable', 'ثمين'], ['enjoyable', 'ممتع'], ['available', 'متوفّر'], ['flexible', 'مرن'] ] },
  { type: 'para', id: 'P5', title: 'فقرة 5', text:
    'I was careless last week and lost my phone. At first, I felt hopeless, because it was my only reliable phone. ' +
    'The pictures inside were priceless, and my work files were valuable too. ' +
    'I called the shop, and a new phone was available the next day. ' +
    'It is comfortable to use, and the battery is strong, but it is not endless. Now it is possible to save everything in a safe place.',
    ar: 'كنت مهملًا الأسبوع الماضي وضاع هاتفي. في البداية شعرت باليأس لأنه كان هاتفي الوحيد الموثوق. الصور التي فيه لا تُقدَّر بثمن وملفات عملي ثمينة أيضًا. اتصلت بالمتجر وكان هاتف جديد متوفرًا في اليوم التالي. هو مريح في الاستعمال وبطاريته قوية لكنها لا تدوم إلى ما لا نهاية. الآن صار ممكنًا حفظ كل شيء في مكان آمن.' },

  { type: 'list', id: 'L11', title: '-ly', kind: 'suffix', mark: 'ly', hint: 'تصف طريقة الفعل: quick → quickly', words: [
    ['quickly', 'بسرعة'], ['slowly', 'ببطء'], ['carefully', 'بحذر'], ['happily', 'بسعادة'],
    ['easily', 'بسهولة'], ['usually', 'عادةً'], ['finally', 'أخيرًا'], ['really', 'حقًّا'] ] },
  { type: 'list', id: 'L12', title: '-ous', kind: 'suffix', mark: 'ous', hint: 'صفات: danger → dangerous', words: [
    ['famous', 'مشهور'], ['dangerous', 'خطير'], ['nervous', 'متوتر'], ['serious', 'جادّ'],
    ['curious', 'فضولي'], ['generous', 'كريم'], ['delicious', 'لذيذ'], ['jealous', 'غيور'] ] },
  { type: 'para', id: 'P6', title: 'فقرة 6', text:
    'My uncle is a famous cook, and I really love his restaurant. He usually works carefully and never cooks quickly, so every dish is delicious. ' +
    'A few days ago, a serious customer asked a curious question about his recipe. My uncle was nervous at first, but he finally answered happily. ' +
    'The kitchen can be dangerous, so he speaks slowly and clearly to his team. ' +
    'He is generous with his time, and young cooks easily learn from him. Some people are jealous of his success.',
    ar: 'عمّي طبّاخ مشهور وأحب مطعمه حقًا. يعمل عادةً بحذر ولا يطبخ أبدًا بسرعة، لذلك كل طبق لذيذ. قبل أيام سأله زبون جاد سؤالًا فضوليًا عن وصفته. كان عمّي متوترًا في البداية لكنه أجاب أخيرًا بسعادة. قد يكون المطبخ خطيرًا لذلك يتكلم ببطء ووضوح مع فريقه. هو كريم بوقته ويتعلم منه الطباخون الشباب بسهولة. بعض الناس يغارون من نجاحه.' }
];
