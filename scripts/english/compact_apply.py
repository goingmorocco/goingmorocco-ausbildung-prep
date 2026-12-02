#!/usr/bin/env python3
"""Emit a compact one-shot DO block (JSON payload) equivalent to a gen_more migration.
Used to apply content through a size-limited SQL channel.   usage: compact_apply.py more_reading"""
import os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
import gen_sql
m = __import__(sys.argv[1])
out = []
for t in m.TESTS:
    gen_sql.validate(t)
    secs = []
    for s in t['sections']:
        qs = []
        for q in s['qs']:
            o, c = gen_sql.shuffled(q)
            qs.append([q['text'], q['why'], c, o])
        secs.append([s['key'], s['name'], s['type'], s['instr'], s['passage'], qs])
    w = t['writing']
    out.append({'tt': t['test_type'], 'ti': t['title'], 'de': t['desc'], 'lv': t['level'], 'mi': t['minutes'],
                'pa': t['passing'], 'sk': t['skill'], 'sp': t['is_skill_practice'], 'ck': 'essay' if t['essay'] else 'quiz',
                'se': secs, 'w': [w['name'], w['minutes'], w['instr'], w['prompt'], w['sample']] if w else None})
js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
assert '$j$' not in js
print("""DO $ep$ DECLARE t jsonb; s jsonb; q jsonb; a jsonb; i int; k int; v_test uuid; v_sec uuid; v_q uuid; n int; BEGIN
FOR t IN SELECT * FROM jsonb_array_elements($j$%s$j$::jsonb) LOOP
  n := 0; FOR s IN SELECT * FROM jsonb_array_elements(t->'se') LOOP n := n + jsonb_array_length(s->5); END LOOP;
  INSERT INTO public.tests (title,description,test_type,track,level,duration_minutes,total_questions,passing_score,is_active,is_skill_practice,skill,content_kind)
  VALUES (t->>'ti',t->>'de',t->>'tt','en',t->>'lv',(t->>'mi')::int,n,(t->>'pa')::int,true,(t->>'sp')::boolean,t->>'sk',t->>'ck')
  ON CONFLICT (test_type) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,track='en',level=EXCLUDED.level,duration_minutes=EXCLUDED.duration_minutes,total_questions=EXCLUDED.total_questions,passing_score=EXCLUDED.passing_score,is_active=true,is_skill_practice=EXCLUDED.is_skill_practice,skill=EXCLUDED.skill,content_kind=EXCLUDED.content_kind
  RETURNING id INTO v_test;
  DELETE FROM public.test_sections WHERE test_id=v_test; DELETE FROM public.test_writing_prompts WHERE test_id=v_test;
  i := 0;
  FOR s IN SELECT * FROM jsonb_array_elements(t->'se') LOOP
    INSERT INTO public.test_sections (test_id,key,name,type,official_duration_minutes,instructions,passage,audio_url,order_index)
    VALUES (v_test,s->>0,s->>1,s->>2,NULL,s->>3,s->>4,NULL,i) RETURNING id INTO v_sec;
    k := 0;
    FOR q IN SELECT * FROM jsonb_array_elements(s->5) LOOP
      INSERT INTO public.test_questions (test_id,section_id,question_text,question_type,points,explanation,order_index)
      VALUES (v_test,v_sec,q->>0,'multiple_choice',1,q->>1,k) RETURNING id INTO v_q;
      INSERT INTO public.test_answers (question_id,answer_text,is_correct,order_index)
      SELECT v_q,e.v,(e.o-1)=(q->>2)::int,(e.o-1)::int FROM jsonb_array_elements_text(q->3) WITH ORDINALITY e(v,o);
      k := k + 1;
    END LOOP;
    i := i + 1;
  END LOOP;
  IF t->'w' IS NOT NULL AND t->>'w' <> 'null' THEN
    INSERT INTO public.test_writing_prompts (test_id,name,official_duration_minutes,instructions,prompt,sample_answer)
    VALUES (v_test,t->'w'->>0,(t->'w'->>1)::int,t->'w'->>2,t->'w'->>3,t->'w'->>4);
  END IF;
END LOOP; END $ep$;""" % js)
