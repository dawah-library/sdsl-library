#!/usr/bin/env python3
import json, re, time, difflib
import torch, torch.nn.functional as F
from transformers import AutoTokenizer, BertForTokenClassification, MBartForConditionalGeneration
from camel_tools.disambig.bert import BERTUnfactoredDisambiguator
from camel_tools.utils.dediac import dediac_ar
torch.set_num_threads(4)
S = json.load(open("tools/bench/sample.json", encoding="utf-8"))
HR = re.compile("[\u064B-\u0652\u0640]")
t0 = time.time()
bd = BERTUnfactoredDisambiguator.pretrained()
gt = AutoTokenizer.from_pretrained('CAMeL-Lab/camelbert-msa-qalb14-ged-13'); gm = BertForTokenClassification.from_pretrained('CAMeL-Lab/camelbert-msa-qalb14-ged-13').eval()
ct = AutoTokenizer.from_pretrained('CAMeL-Lab/arabart-qalb14-gec-ged-13'); cm = MBartForConditionalGeneration.from_pretrained('CAMeL-Lab/arabart-qalb14-gec-ged-13').eval()
print("LOAD_SEC %.1f" % (time.time() - t0), flush=True)

def fix(text):
    ws = text.split()
    dis = bd.disambiguate(ws)
    pp = ' '.join(dediac_ar(d.analyses[0].analysis['diac']) for d in dis)
    inp = gt([pp], return_tensors='pt', truncation=True, max_length=500)
    with torch.no_grad(): lg = gm(**inp).logits
    preds = F.softmax(lg, dim=-1).squeeze()[1:-1]
    labs = [gm.config.id2label[p.item()] for p in torch.argmax(preds, -1)]
    l2i = cm.config.ged_label2id; toks, gl = [], []
    for w, l in zip(pp.split(), labs):
        wt = ct.tokenize(w)
        toks += wt; gl += [l] * len(wt)
    ids = [ct.bos_token_id] + ct.convert_tokens_to_ids(toks) + [ct.eos_token_id]
    lab = [l2i['UC']] + [l2i.get(l, l2i['<pad>']) for l in gl] + [l2i['UC']]
    with torch.no_grad():
        out = cm.generate(torch.tensor([ids]), num_beams=5, max_length=400, num_return_sequences=1, no_repeat_ngram_size=0, early_stopping=False, ged_tags=torch.tensor([lab]), attention_mask=torch.tensor([[1] * len(ids)]))
    return ct.batch_decode(out, skip_special_tokens=True, clean_up_tokenization_spaces=False)[0]

for name, items in (("clean_digital", [HR.sub("", x["t"]) for x in S["tashkeel"][::3]][:30]), ("ocr_reviewed", [x["t"] for x in S["ocr"]][:30])):
    t1 = time.time(); ch = 0; wd = 0; tw = 0; ex = []
    for t in items:
        try: o = fix(t)
        except Exception as e: print("ERR", repr(e)[:200]); continue
        a, b = t.split(), o.split(); tw += len(a)
        sm = difflib.SequenceMatcher(None, a, b)
        d = [(" ".join(a[i1:i2]), " ".join(b[j1:j2])) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != 'equal']
        ch += bool(d); wd += len(d)
        if d and len(ex) < 14: ex += d[:2]
    print("GEC %s: lines=%d lines_changed=%d changes=%d words=%d change_rate=%.1f%% sec_per_line=%.2f" % (name, len(items), ch, wd, tw, 100 * wd / max(tw, 1), (time.time() - t1) / len(items)), flush=True)
    print("  EXAMPLES:", " || ".join("%s -> %s" % e for e in ex[:14]), flush=True)
