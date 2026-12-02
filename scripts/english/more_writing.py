from lib import *
from drills import drill_essay

# Additional English writing practice: three AI-graded writing tasks and three
# language drills (grammar / vocabulary for writing).

def drill_language(tt, title, level, name, qs):
    return T(tt, title, "تدريب لغوي لتحسين كتابتك — حوالي 6 دقائق", level, 6,
             sections=[S("writing1", name, "language", None, qs)], skill="writing")


TESTS = [
    # ------------------------------------------------------------------ essays (AI-graded)
    drill_essay("skill_en_writing_a2_email_weekend", "Writing Activity: An Email to a Friend about the Weekend",
        "رسالة إلكترونية قصيرة لصديق (A2) — تقييم فوري بالذكاء الاصطناعي", "A2", 15,
        "Informal email (A2)", "اكتب 70–100 كلمة. استعمل Hi / Dear وانهِ بـ Best wishes أو See you soon.",
        "You are going to visit your friend Alex next weekend.\n\nWrite an email to Alex. In your email:\n• say which day you will arrive and what time\n• say what you would like to do together\n• ask Alex a question about the weekend\n\nWrite 70–100 words.",
        """Hi Alex,

I'm so happy that I can visit you next weekend! I will arrive on Saturday morning at about ten o'clock by train. Can you meet me at the station?

On Saturday I would like to see the old town and have lunch in a nice restaurant. In the evening we could watch a film at your flat. On Sunday I want to go for a walk in the park before my train home.

Do you have any plans for Sunday afternoon? Please tell me what the weather will be like, too.

See you soon!
Sam"""),

    drill_essay("skill_en_writing_b1_complaint_email", "Writing Activity: A Complaint Email about a Faulty Product",
        "رسالة شكوى شبه رسمية (B1) — تقييم فوري بالذكاء الاصطناعي", "B1", 20,
        "Semi-formal email (B1)", "اكتب 120–150 كلمة على الأقل. ابدأ بـ Dear Sir or Madam وانهِ بـ Yours faithfully أو Kind regards.",
        "Two weeks ago you bought a pair of wireless headphones from an online shop. They stopped working after three days.\n\nWrite an email to the shop. In your email:\n• explain what you bought and what the problem is\n• say what you have already tried\n• say what you would like the shop to do\n\nWrite at least 120 words.",
        """Dear Sir or Madam,

I am writing to complain about a pair of wireless headphones (order number 48213) that I bought from your website on 3 March. They arrived on time and worked well for three days, but then the left earphone stopped producing any sound.

I have tried charging them for several hours and connecting them to two different phones, but the problem is still the same. I have also reset them following the instructions on your website, without success.

Since the headphones are clearly faulty, I would like you to send me a replacement as soon as possible. If this is not possible, I would prefer a full refund to my bank card. I can send photographs of the product and the receipt if you need them.

I look forward to hearing from you within the next few days.

Yours faithfully,
Leila Amrani"""),

    drill_essay("skill_en_writing_b2_social_media_essay", "Writing Activity: Essay — Social Media and Young People",
        "مقال رأي بنمط IELTS/Cambridge (B2) — تقييم فوري بالذكاء الاصطناعي", "B2", 40,
        "Opinion essay (B2)", "اكتب 220–260 كلمة. نظّم مقالك في مقدمة وفقرتين أو ثلاث وخاتمة، واستعمل أدوات ربط متنوعة.",
        "Some people believe that social media has a mainly negative effect on young people. Others think the benefits are greater than the risks.\n\nDiscuss both views and give your own opinion.\n\nWrite 220–260 words.",
        """Social media has become part of daily life for most teenagers, and opinions about its influence are divided. While some people see it as a threat to young people's well-being, others value the opportunities it offers. In my view, both sides have a point, but the effect depends largely on how it is used.

Critics make several valid arguments. First, constant comparison with carefully edited images can damage self-esteem, particularly among teenage girls. Second, the endless flow of notifications makes it difficult to concentrate on schoolwork, and many young people sleep less than they should because they check their phones late at night. There is also the risk of cyberbullying, which can follow a victim home in a way that traditional bullying could not.

On the other hand, social media brings real benefits. It allows teenagers to stay in touch with friends and relatives who live far away, and it can give a voice to young people who feel isolated in their own communities. Furthermore, it is a rich source of information: many students use video platforms to understand difficult topics, learn languages or discover new careers.

In conclusion, social media is neither entirely harmful nor entirely beneficial. Parents and schools should therefore teach young people to use it critically and to set limits on their screen time, rather than trying to ban it. With guidance, its advantages can outweigh its dangers."""),

    # ------------------------------------------------------------------ language drills
    drill_language("skill_en_writing_a2_prepositions", "Writing Practice: Prepositions of Time and Place", "A2", "Prepositions",
        [Q("The train leaves ------- 7:45 in the morning.", ["in", "at", "on", "by"], 1, "'At' is used with clock times."),
         Q("My birthday is ------- the fifth of June.", ["in", "at", "on", "to"], 2, "'On' is used with dates and days."),
         Q("We usually go on holiday ------- August.", ["at", "on", "in", "for"], 2, "'In' is used with months."),
         Q("She has lived in London ------- 2019.", ["for", "since", "from", "during"], 1, "'Since' + a point in time."),
         Q("He is waiting ------- the bus stop.", ["at", "in", "on", "to"], 0, "'At' a place seen as a point."),
         Q("I put the keys ------- the table, next to your phone.", ["in", "at", "on", "under"], 2, "'On' = on the surface."),
         Q("The shop is ------- the bank and the post office.", ["between", "among", "across", "behind"], 0, "'Between' two things.")]),

    drill_language("skill_en_writing_b1_conditionals", "Writing Practice: First and Second Conditionals", "B1", "Conditionals",
        [Q("If it ------- tomorrow, we will stay at home.", ["rains", "will rain", "rained", "would rain"], 0, "First conditional: present simple in the if-clause."),
         Q("If I ------- more money, I would buy a bigger flat.", ["have", "had", "will have", "would have"], 1, "Second conditional: past simple in the if-clause."),
         Q("If you study hard, you ------- the exam.", ["would pass", "will pass", "passed", "pass"], 1, "First conditional result clause: will + infinitive."),
         Q("What ------- you do if you lost your passport abroad?", ["will", "would", "do", "did"], 1, "Second conditional: would + infinitive."),
         Q("If I ------- you, I would apologise to her.", ["am", "was being", "were", "will be"], 2, "'If I were you' is the standard advice form."),
         Q("Unless you ------- now, you will miss the train.", ["leave", "don't leave", "left", "will leave"], 0, "'Unless' = 'if not', so the verb stays positive."),
         Q("She would travel more if she ------- so busy.", ["isn't", "wasn't", "won't be", "hadn't been"], 1, "Second conditional: 'if she wasn't / weren't so busy'.")]),

    drill_language("skill_en_writing_b2_word_formation", "Writing Practice: Word Formation and Collocations", "B2", "Word formation",
        [Q("The company's ------- in the Asian market has been remarkable. (grow)", ["grown", "growth", "growing", "grower"], 1, "A noun is needed after 'company's'."),
         Q("It is ------- to predict what will happen next year. (possible)", ["impossible", "unpossible", "disposible", "nonpossible"], 0, "The negative of 'possible' is 'impossible'."),
         Q("She made a ------- decision to leave her job. (courage)", ["courage", "courageous", "couragely", "encourage"], 1, "An adjective is needed before 'decision'."),
         Q("We need to ------- a decision before Friday.", ["do", "make", "give", "put"], 1, "The collocation is 'make a decision'."),
         Q("The new law will ------- a significant impact on small businesses.", ["make", "do", "have", "put"], 2, "'Have an impact on' is the collocation."),
         Q("The manager ------- the team on their excellent results. (congratulate)", ["congratulated", "congratulate", "congratulation", "congratulating"], 0, "A past-tense verb is needed ('congratulate somebody on something')."),
         Q("Heavy rain caused ------- damage to the crops. (extend)", ["extensive", "extended", "extension", "extensively"], 0, "'Extensive damage' = large in area or amount.")]),
]
