-- Word Hunt for the English track: open the game to every track (only article_rush stays German-only)
-- and add English words + sentences so it has content. Additive; existing rows are skipped.
DO $$
DECLARE src TEXT;
BEGIN
    SELECT pg_get_functiondef(p.oid) INTO src FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = 'game_start';
    IF src LIKE '%IF p_game IN (''article_rush'',''word_hunt'') AND p_track <> ''de''%' THEN
        src := replace(src, 'IF p_game IN (''article_rush'',''word_hunt'') AND p_track <> ''de''', 'IF p_game = ''article_rush'' AND p_track <> ''de''');
        EXECUTE src;
    END IF;
END $$;

insert into public.game_words (track, level, word, article, kind, gloss_fr, gloss_ar) values
('en','A1','bread',null,'noun','pain','خبز'),('en','A1','milk',null,'noun','lait','حليب'),('en','A1','coffee',null,'noun','café','قهوة'),('en','A1','tea',null,'noun','thé','شاي'),
('en','A1','city',null,'noun','ville','مدينة'),('en','A1','car',null,'noun','voiture','سيارة'),('en','A1','bus',null,'noun','bus','حافلة'),('en','A1','train',null,'noun','train','قطار'),
('en','A1','dog',null,'noun','chien','كلب'),('en','A1','cat',null,'noun','chat','قطة'),('en','A1','brother',null,'noun','frère','أخ'),('en','A1','sister',null,'noun','sœur','أخت'),
('en','A1','mother',null,'noun','mère','أم'),('en','A1','father',null,'noun','père','أب'),('en','A1','day',null,'noun','jour','يوم'),('en','A1','week',null,'noun','semaine','أسبوع'),
('en','A1','name',null,'noun','nom','اسم'),('en','A1','money',null,'noun','argent','مال'),('en','A1','doctor',null,'noun','médecin','طبيب'),('en','A1','room',null,'noun','chambre','غرفة'),
('en','A1','door',null,'noun','porte','باب'),('en','A1','work',null,'verb','travailler','يعمل'),('en','A1','live',null,'verb','habiter','يسكن'),('en','A1','learn',null,'verb','apprendre','يتعلّم'),
('en','A1','speak',null,'verb','parler','يتحدّث'),('en','A1','buy',null,'verb','acheter','يشتري'),('en','A1','open',null,'verb','ouvrir','يفتح'),('en','A1','new',null,'adjective','nouveau','جديد'),
('en','A1','old',null,'adjective','vieux','قديم'),('en','A1','good',null,'adjective','bon','جيد'),('en','A1','beautiful',null,'adjective','beau','جميل'),
('en','A2','bill',null,'noun','facture','فاتورة'),('en','A2','holiday',null,'noun','vacances','عطلة'),('en','A2','hospital',null,'noun','hôpital','مستشفى'),('en','A2','pharmacy',null,'noun','pharmacie','صيدلية'),
('en','A2','invitation',null,'noun','invitation','دعوة'),('en','A2','trip',null,'noun','voyage','رحلة'),('en','A2','job',null,'noun','emploi','وظيفة'),('en','A2','address',null,'noun','adresse','عنوان'),
('en','A2','mistake',null,'noun','erreur','خطأ'),('en','A2','message',null,'noun','message','رسالة'),('en','A2','kitchen',null,'noun','cuisine','مطبخ'),('en','A2','visit',null,'verb','visiter','يزور'),
('en','A2','invite',null,'verb','inviter','يدعو'),('en','A2','prepare',null,'verb','préparer','يحضّر'),('en','A2','arrive',null,'verb','arriver','يصل'),('en','A2','leave',null,'verb','partir','يغادر'),
('en','A2','important',null,'adjective','important','مهم'),('en','A2','difficult',null,'adjective','difficile','صعب'),('en','A2','tired',null,'adjective','fatigué','متعب'),('en','A2','hungry',null,'adjective','affamé','جائع'),
('en','A2','cheap',null,'adjective','bon marché','رخيص'),('en','A2','expensive',null,'adjective','cher','غالٍ'),
('en','B1','decision',null,'noun','décision','قرار'),('en','B1','interview',null,'noun','entretien','مقابلة'),('en','B1','society',null,'noun','société','مجتمع'),('en','B1','advantage',null,'noun','avantage','ميزة'),
('en','B1','disadvantage',null,'noun','inconvénient','عيب'),('en','B1','success',null,'noun','succès','نجاح'),('en','B1','knowledge',null,'noun','connaissance','معرفة'),('en','B1','employee',null,'noun','employé','موظف'),
('en','B1','challenge',null,'noun','défi','تحدٍّ'),('en','B1','goal',null,'noun','objectif','هدف'),('en','B1','decide',null,'verb','décider','يقرّر'),('en','B1','avoid',null,'verb','éviter','يتجنّب'),
('en','B1','solve',null,'verb','résoudre','يحلّ'),('en','B1','recommend',null,'verb','recommander','يوصي'),('en','B1','satisfied',null,'adjective','satisfait','راضٍ'),('en','B1','independent',null,'adjective','indépendant','مستقل'),
('en','B1','useful',null,'adjective','utile','مفيد'),('en','B1','necessary',null,'adjective','nécessaire','ضروري')
on conflict (track, level, word) do nothing;

insert into public.game_sentences (track, level, words, variants, gloss_fr, gloss_ar)
select 'en', v.level, v.words::jsonb, v.variants::jsonb, v.fr, v.ar from (values
('A1','["My","name","is","Sara"]','[]','Je m''appelle Sara.','اسمي سارة.'),
('A1','["I","live","in","Casablanca"]','[]','J''habite à Casablanca.','أسكن في الدار البيضاء.'),
('A1','["She","is","my","sister"]','[]','C''est ma sœur.','هي أختي.'),
('A1','["We","eat","bread","in","the","morning"]','[["In","the","morning","we","eat","bread"]]','Nous mangeons du pain le matin.','نأكل الخبز في الصباح.'),
('A1','["He","drinks","a","cup","of","tea"]','[]','Il boit une tasse de thé.','هو يشرب كوب شاي.'),
('A1','["The","book","is","on","the","table"]','[]','Le livre est sur la table.','الكتاب على الطاولة.'),
('A1','["I","have","two","brothers"]','[]','J''ai deux frères.','لدي أخوان.'),
('A1','["Where","is","the","school"]','[]','Où est l''école ?','أين المدرسة؟'),
('A1','["They","are","very","happy"]','[]','Ils sont très heureux.','هم سعداء جدًا.'),
('A1','["I","like","my","new","house"]','[]','J''aime ma nouvelle maison.','أحب منزلي الجديد.'),
('A1','["What","time","is","it"]','[]','Quelle heure est-il ?','كم الساعة؟'),
('A1','["Do","you","speak","English"]','[]','Parlez-vous anglais ?','هل تتحدث الإنجليزية؟'),
('A2','["I","am","going","to","the","pharmacy"]','[]','Je vais à la pharmacie.','أنا ذاهب إلى الصيدلية.'),
('A2','["We","went","to","the","hospital","yesterday"]','[["Yesterday","we","went","to","the","hospital"]]','Nous sommes allés à l''hôpital hier.','ذهبنا إلى المستشفى أمس.'),
('A2','["She","has","an","appointment","at","ten","o''clock"]','[]','Elle a un rendez-vous à dix heures.','لديها موعد في الساعة العاشرة.'),
('A2','["Can","you","help","me","please"]','[]','Pouvez-vous m''aider s''il vous plaît ?','هل يمكنك مساعدتي من فضلك؟'),
('A2','["The","train","was","late"]','[]','Le train était en retard.','كان القطار متأخرًا.'),
('A2','["I","forgot","my","luggage"]','[]','J''ai oublié mes bagages.','نسيت أمتعتي.'),
('A2','["He","is","tired","because","he","worked","all","day"]','[]','Il est fatigué parce qu''il a travaillé toute la journée.','هو متعب لأنه عمل طوال اليوم.'),
('A2','["My","neighbour","invited","me","to","dinner"]','[]','Mon voisin m''a invité à dîner.','دعاني جاري إلى العشاء.'),
('A2','["It","is","too","expensive","for","me"]','[]','C''est trop cher pour moi.','إنه غالٍ جدًا بالنسبة لي.'),
('A2','["We","are","visiting","our","grandparents","on","Sunday"]','[["On","Sunday","we","are","visiting","our","grandparents"]]','Nous rendons visite à nos grands-parents dimanche.','نزور أجدادنا يوم الأحد.'),
('A2','["The","weather","is","cold","today"]','[["Today","the","weather","is","cold"]]','Il fait froid aujourd''hui.','الطقس بارد اليوم.'),
('A2','["Please","open","the","window"]','[]','Ouvrez la fenêtre, s''il vous plaît.','افتح النافذة من فضلك.'),
('B1','["If","I","had","more","time","I","would","travel","more"]','[]','Si j''avais plus de temps, je voyagerais davantage.','لو كان لدي وقت أكثر لسافرت أكثر.'),
('B1','["I","have","been","learning","English","for","two","years"]','[]','J''apprends l''anglais depuis deux ans.','أتعلّم الإنجليزية منذ سنتين.'),
('B1','["He","decided","to","apply","for","the","job"]','[]','Il a décidé de postuler à ce poste.','قرّر التقدّم لهذه الوظيفة.'),
('B1','["The","advantage","is","that","it","is","very","cheap"]','[]','L''avantage, c''est que c''est très bon marché.','الميزة هي أنه رخيص جدًا.'),
('B1','["Although","it","was","raining","we","went","for","a","walk"]','[]','Bien qu''il pleuve, nous sommes allés nous promener.','رغم أن السماء كانت تمطر ذهبنا للتنزّه.'),
('B1','["She","is","responsible","for","the","whole","team"]','[]','Elle est responsable de toute l''équipe.','هي مسؤولة عن الفريق كله.'),
('B1','["I","would","recommend","this","book","to","everyone"]','[]','Je recommanderais ce livre à tout le monde.','أنصح الجميع بهذا الكتاب.'),
('B1','["We","need","to","solve","this","problem","quickly"]','[]','Nous devons résoudre ce problème rapidement.','نحتاج إلى حلّ هذه المشكلة بسرعة.'),
('B1','["He","asked","me","whether","I","was","satisfied"]','[]','Il m''a demandé si j''étais satisfait.','سألني إن كنت راضيًا.'),
('B1','["Learning","a","language","opens","many","opportunities"]','[]','Apprendre une langue ouvre de nombreuses opportunités.','تعلّم لغة يفتح فرصًا كثيرة.'),
('B1','["They","improved","their","English","by","reading","a","lot"]','[]','Ils ont amélioré leur anglais en lisant beaucoup.','حسّنوا إنجليزيتهم بالقراءة الكثيرة.'),
('B1','["The","interview","was","easier","than","I","expected"]','[]','L''entretien était plus facile que prévu.','كانت المقابلة أسهل مما توقعت.')
) v(level, words, variants, fr, ar)
where not exists (select 1 from public.game_sentences s where s.track='en' and s.words = v.words::jsonb);

NOTIFY pgrst, 'reload schema';
