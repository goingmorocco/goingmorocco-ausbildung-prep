#!/usr/bin/env python3
"""English game content (words + sentences) -> 20240146000000_english_more_games.sql.
Additive: words use ON CONFLICT DO NOTHING, sentences are skipped if already present."""
import os, json
# (word, kind, arabic, french)
W = {
 'A1': [('tomato','noun','طماطم','tomate'),('banana','noun','موز','banane'),('rice','noun','أرز','riz'),('chicken','noun','دجاج','poulet'),
        ('egg','noun','بيضة','œuf'),('bag','noun','حقيبة','sac'),('phone','noun','هاتف','téléphone'),('table','noun','طاولة','table'),
        ('chair','noun','كرسي','chaise'),('window','noun','نافذة','fenêtre'),('garden','noun','حديقة','jardin'),('street','noun','شارع','rue'),
        ('shop','noun','متجر','magasin'),('rain','noun','مطر','pluie'),('hot','adjective','حار','chaud'),('clean','adjective','نظيف','propre'),
        ('listen','verb','يستمع','écouter'),('sleep','verb','ينام','dormir'),('cook','verb','يطبخ','cuisiner'),('play','verb','يلعب','jouer'),
        ('wash','verb','يغسل','laver'),('wear','verb','يرتدي','porter')],
 'A2': [('airport','noun','مطار','aéroport'),('passport','noun','جواز سفر','passeport'),('receipt','noun','وصل','reçu'),('customer','noun','زبون','client'),
        ('museum','noun','متحف','musée'),('journey','noun','رحلة','voyage'),('queue','noun','طابور','file d’attente'),('platform','noun','رصيف المحطة','quai'),
        ('repair','verb','يصلح','réparer'),('cancel','verb','يلغي','annuler'),('receive','verb','يتلقى','recevoir'),('rent','verb','يستأجر','louer'),
        ('order','verb','يطلب','commander'),('polite','adjective','مهذب','poli'),('healthy','adjective','صحي','sain'),('noisy','adjective','صاخب','bruyant'),
        ('quiet','adjective','هادئ','calme'),('nervous','adjective','متوتر','nerveux'),('popular','adjective','مشهور','populaire'),('available','adjective','متوفر','disponible')],
 'B1': [('advice','noun','نصيحة','conseil'),('benefit','noun','فائدة','avantage'),('community','noun','مجتمع محلي','communauté'),('competition','noun','منافسة','compétition'),
        ('damage','noun','ضرر','dommage'),('effort','noun','جهد','effort'),('opinion','noun','رأي','opinion'),('pollution','noun','تلوث','pollution'),
        ('risk','noun','خطر','risque'),('argue','verb','يجادل','se disputer'),('complain','verb','يشتكي','se plaindre'),('consider','verb','يفكر في','envisager'),
        ('encourage','verb','يشجع','encourager'),('imagine','verb','يتخيل','imaginer'),('require','verb','يتطلب','exiger'),('efficient','adjective','فعّال','efficace'),
        ('flexible','adjective','مرن','flexible'),('annoying','adjective','مزعج','agaçant')],
 'B2': [('evidence','noun','دليل','preuve'),('approach','noun','أسلوب / مقاربة','approche'),('perspective','noun','وجهة نظر','perspective'),('tendency','noun','ميل','tendance'),
        ('unemployment','noun','بطالة','chômage'),('assume','verb','يفترض','supposer'),('contribute','verb','يساهم','contribuer'),('convince','verb','يقنع','convaincre'),
        ('demonstrate','verb','يثبت','démontrer'),('emphasize','verb','يؤكد على','souligner'),('establish','verb','يؤسس','établir'),('evaluate','verb','يقيّم','évaluer'),
        ('overcome','verb','يتغلب على','surmonter'),('controversial','adjective','مثير للجدل','controversé'),('crucial','adjective','حاسم','crucial'),('inevitable','adjective','لا مفر منه','inévitable'),
        ('reluctant','adjective','متردد','réticent'),('significant','adjective','مهم / ملحوظ','significatif'),('sustainable','adjective','مستدام','durable'),('widespread','adjective','منتشر','répandu'),
        ('comprehensive','adjective','شامل','complet'),('vulnerable','adjective','هشّ / معرض للخطر','vulnérable')],
}
# (sentence, arabic, french)
S = {
 'A1': [("I get up at seven o'clock","أستيقظ في الساعة السابعة.","Je me lève à sept heures."),
        ("She has a red bag","لديها حقيبة حمراء.","Elle a un sac rouge."),
        ("My father works in a bank","يعمل أبي في بنك.","Mon père travaille dans une banque."),
        ("We play football on Sunday","نلعب كرة القدم يوم الأحد.","Nous jouons au football le dimanche."),
        ("Can I have some water please","هل يمكنني الحصول على بعض الماء من فضلك؟","Puis-je avoir de l'eau, s'il vous plaît ?"),
        ("The shop is next to the park","المتجر بجانب الحديقة.","Le magasin est à côté du parc."),
        ("I do not like hot coffee","لا أحب القهوة الساخنة.","Je n'aime pas le café chaud."),
        ("He is washing his car","إنه يغسل سيارته.","Il lave sa voiture."),
        ("There are three chairs in the kitchen","هناك ثلاثة كراسٍ في المطبخ.","Il y a trois chaises dans la cuisine."),
        ("Where are you from","من أين أنت؟","D'où venez-vous ?")],
 'A2': [("Our flight leaves at half past six","تقلع رحلتنا في السادسة والنصف.","Notre vol part à six heures et demie."),
        ("I have lost my passport","لقد أضعتُ جواز سفري.","J'ai perdu mon passeport."),
        ("She is going to cancel the reservation","ستلغي الحجز.","Elle va annuler la réservation."),
        ("We waited in the queue for an hour","انتظرنا في الطابور ساعة كاملة.","Nous avons fait la queue pendant une heure."),
        ("Could you repeat that more slowly","هل يمكنك أن تعيد ذلك ببطء أكثر؟","Pourriez-vous répéter plus lentement ?"),
        ("It was the most popular museum in the city","كان أشهر متحف في المدينة.","C'était le musée le plus populaire de la ville."),
        ("I have never been to London","لم أزر لندن من قبل.","Je ne suis jamais allé à Londres."),
        ("He is taller than his brother","هو أطول من أخيه.","Il est plus grand que son frère."),
        ("You must show your ticket to the driver","يجب أن تُري تذكرتك للسائق.","Vous devez montrer votre billet au conducteur."),
        ("They are moving to a quieter neighbourhood","سينتقلون إلى حي أكثر هدوءًا.","Ils déménagent dans un quartier plus calme.")],
 'B1': [("If you had told me earlier I would have helped you","لو أخبرتني قبل ذلك لساعدتك.","Si tu me l'avais dit plus tôt, je t'aurais aidé."),
        ("The meeting has been postponed until next week","تم تأجيل الاجتماع إلى الأسبوع القادم.","La réunion a été reportée à la semaine prochaine."),
        ("I am not used to getting up so early","لست معتادًا على الاستيقاظ باكرًا هكذا.","Je n'ai pas l'habitude de me lever si tôt."),
        ("She suggested that we should take a taxi","اقترحت أن نأخذ سيارة أجرة.","Elle a suggéré que nous prenions un taxi."),
        ("The more you practise the better you become","كلما تدربت أكثر أصبحت أفضل.","Plus tu t'entraînes, meilleur tu deviens."),
        ("He complained about the noise to the manager","اشتكى من الضجيج إلى المدير.","Il s'est plaint du bruit auprès du directeur."),
        ("Cars are not allowed in the city centre","السيارات ممنوعة في وسط المدينة.","Les voitures sont interdites dans le centre-ville."),
        ("I wish I could speak English more fluently","أتمنى لو أستطيع التحدث بالإنجليزية بطلاقة أكبر.","J'aimerais pouvoir parler anglais plus couramment.")],
 'B2': [("Had I known about the delay I would have left earlier","لو علمتُ بالتأخير لغادرتُ مبكرًا.","Si j'avais su pour le retard, je serais parti plus tôt."),
        ("The government is under pressure to reduce unemployment","الحكومة تحت ضغط لخفض البطالة.","Le gouvernement est sous pression pour réduire le chômage."),
        ("Despite the evidence many people remain unconvinced","رغم الأدلة، لا يزال كثيرون غير مقتنعين.","Malgré les preuves, beaucoup de gens restent sceptiques."),
        ("It is widely believed that sleep improves memory","يُعتقد على نطاق واسع أن النوم يحسّن الذاكرة.","On pense généralement que le sommeil améliore la mémoire."),
        ("Not only did she pass the exam but she also won a prize","لم تنجح في الامتحان فحسب بل فازت أيضًا بجائزة.","Non seulement elle a réussi l'examen, mais elle a aussi gagné un prix."),
        ("The company has established a reputation for reliable service","أسست الشركة سمعة طيبة في الخدمة الموثوقة.","L'entreprise s'est forgé une réputation de service fiable."),
        ("Renewable energy will play a crucial role in the future","ستلعب الطاقة المتجددة دورًا حاسمًا في المستقبل.","Les énergies renouvelables joueront un rôle crucial à l'avenir."),
        ("She was reluctant to accept the offer without more information","كانت مترددة في قبول العرض دون مزيد من المعلومات.","Elle hésitait à accepter l'offre sans plus d'informations.")],
}
def q(s): return "'" + s.replace("'", "''") + "'"
out = ["-- More English game content: words and sentences (A1-B2).",
       "-- Generated by scripts/english/more_games.py. Additive: existing rows are never changed.", ""]
for lv, rows in W.items():
    vals = ",\n  ".join(f"('en',{q(lv)},{q(w)},{q(k)},{q(a)},{q(f)})" for w, k, a, f in rows)
    out.append(f"INSERT INTO public.game_words (track, level, word, kind, gloss_ar, gloss_fr) VALUES\n  {vals}\nON CONFLICT (track, level, word) DO NOTHING;\n")
for lv, rows in S.items():
    for s, a, f in rows:
        words = json.dumps(s.split(), ensure_ascii=False)
        out.append(f"INSERT INTO public.game_sentences (track, level, words, variants, gloss_ar, gloss_fr)\n  SELECT 'en',{q(lv)},{q(words)}::jsonb,'[]'::jsonb,{q(a)},{q(f)}\n  WHERE NOT EXISTS (SELECT 1 FROM public.game_sentences WHERE track='en' AND level={q(lv)} AND words={q(words)}::jsonb);")
sql = "\n".join(out) + "\n"
here = os.path.dirname(__file__)
open(os.path.join(here, '..', '..', 'supabase', 'migrations', '20240146000000_english_more_games.sql'), 'w', encoding='utf-8').write(sql)
print(sum(len(v) for v in W.values()), 'words,', sum(len(v) for v in S.values()), 'sentences')
