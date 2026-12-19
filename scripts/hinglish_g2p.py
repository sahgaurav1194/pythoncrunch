"""Hinglish (Roman script) -> phonemes for the Kokoro Hindi voice, used by scripts/voice.py.

Hindi words (the HINDI set below; add words when new Hinglish lessons use them) are converted by simple
romanisation rules into the IPA symbols espeak-ng uses for Hindi; English words and code go through
espeak-ng en-us as usual. OVERRIDE fixes the words the rules get wrong. Stdlib only.
"""
import re

OVERRIDE = {
    'hai': 'hɛː', 'hain': 'hɛ̃ː', 'mein': 'mẽː', 'main': 'mɛ̃ː', 'nahi': 'nʌhˈiː', 'nahin': 'nʌhˈĩː',
    'toh': 'toː', 'woh': 'ʋoː', 'yeh': 'jeː', 'ke': 'keː', 'ki': 'kiː', 'ko': 'koː', 'se': 'seː',
    'ka': 'kaː', 'hi': 'hiː', 'bhi': 'bʰiː', 'aur': 'ɔːɾ', 'par': 'pʌɾ', 'jo': 'ɟoː', 'do': 'doː',
    'ho': 'hoː', 'ya': 'jaː', 'na': 'naː', 'kya': 'kjaː', 'kyun': 'kjũː', 'kyunki': 'kjˈũːki',
    'theek': 'ʈʰˈiːk', 'thodi': 'tʰˈoːɽiː', 'chhote': 'cʰˈoːʈeː', 'chhoti': 'cʰˈoːʈiː', 'chhod': 'cʰˈoːɽ',
    'chhoota': 'cʰˈuːtaː', 'chhupi': 'cʰˈʊpiː', 'chhupa': 'cʰˈʊpaː', 'tootha': 'ʈˈuːʈaː', 'toota': 'ʈˈuːʈaː',
    'chahiye': 'cˈaːhɪjeː', 'pehle': 'pˈɛhleː', 'pehla': 'pˈɛhlaː', 'pehli': 'pˈɛhliː', 'kehte': 'kˈɛhteː',
    'kehta': 'kˈɛhtaː', 'rehta': 'ɾˈɛhtaː', 'rehte': 'ɾˈɛhteː', 'rehti': 'ɾˈɛhtiː', 'tum': 'tʊm',
    'hum': 'hʊm', 'humein': 'hʊmˈẽː', 'unhe': 'ʊnˈɦẽː', 'inhe': 'ɪnˈɦẽː', 'jinhe': 'ɟɪnˈɦẽː', 'jise': 'ɟˈɪseː',
    'ise': 'ˈɪseː', 'usme': 'ˈʊsmẽː', 'inme': 'ˈɪnmẽː', 'jisme': 'ɟˈɪsmẽː', 'apne': 'ˈʌpneː',
    'neeche': 'nˈiːceː', 'upar': 'ʊpˈʌɾ', 'andar': 'ˈʌndʌɾ', 'bahar': 'bˈaːhʌɾ', 'saath': 'saːtʰ',
    'baad': 'baːd', 'beech': 'biːc', 'jagah': 'ɟˈʌɡaːh', 'tarah': 'tˈʌɾaːh', 'wajah': 'ʋˈʌɟaːh', 'matlab': 'mˈʌtlʌb',
    'isliye': 'ˈɪslɪjeː', 'liye': 'lˈɪjeː', 'kaunsa': 'kˈɔːnsaː', 'kaunsi': 'kˈɔːnsiː', 'kaise': 'kˈɛːseː',
    'aisa': 'ˈɛːsaː', 'aisi': 'ˈɛːsiː', 'aise': 'ˈɛːseː', 'jaise': 'ɟˈɛːseː', 'jaisa': 'ɟˈɛːsaː', 'jaisi': 'ɟˈɛːsiː',
    'waise': 'ʋˈɛːseː', 'hamesha': 'hʌmˈeːʃaː', 'sirf': 'sɪɾf', 'bas': 'bʌs', 'ab': 'ʌb', 'tab': 'tʌb', 'jab': 'ɟʌb',
    'sab': 'sʌb', 'kuch': 'kʊc', 'koi': 'kˈoːiː', 'kisi': 'kˈɪsiː', 'kis': 'kɪs', 'kai': 'kʌiː', 'ek': 'eːk',
    'teen': 'tiːn', 'das': 'dʌs', 'nau': 'nɔː', 'dono': 'dˈoːnoː', 'teeno': 'tˈiːnoː', 'haan': 'hãː',
    'yahan': 'jʌhˈãː', 'wahan': 'ʋʌhˈãː', 'jahan': 'ɟʌhˈãː', 'kahin': 'kʌhˈĩː', 'wahin': 'ʋʌhˈĩː',
    'yaani': 'jˈaːniː', 'yahi': 'jʌhˈiː', 'wahi': 'ʋʌhˈiː', 'usi': 'ʊsˈiː', 'isi': 'ɪsˈiː', 'khud': 'kʰʊd',
    'khaali': 'kʰˈaːliː', 'poora': 'pˈuːɾaː', 'poori': 'pˈuːɾiː', 'poore': 'pˈuːɾeː', 'zaroori': 'zʌɾˈuːɾiː',
    'zaroorat': 'zʌɾˈuːɾʌt', 'dhyan': 'dʰjaːn', 'gayab': 'ɡaːjˈʌb', 'farak': 'fˈʌɾʌk', 'galat': 'ɡʌlˈʌt',
    'sahi': 'sˈʌhiː', 'asli': 'ˈʌsliː', 'naya': 'nˈʌjaː', 'nayi': 'nˈʌjiː', 'naye': 'nˈʌjeː', 'gaya': 'ɡˈʌjaː',
    'aap': 'aːp', 'aapka': 'ˈaːpkaː', 'tha': 'tʰaː', 'hui': 'hʊˈiː', 'hue': 'hʊˈeː', 'hua': 'hʊˈaː',
    'mil': 'mɪl', 'saaf': 'saːf', 'dekho': 'dˈeːkʰoː', 'likho': 'lˈɪkʰoː', 'padho': 'pˈʌɽʰoː', 'chalo': 'cˈʌloː',
    'karo': 'kˈʌɾoː', 'baar': 'baːɾ', 'waqt': 'ʋʌkt', 'tak': 'tʌk', 'phir': 'pʰɪɾ', 'agar': 'ʌɡˈʌɾ',
    'lekin': 'lˈeːkɪn', 'bilkul': 'bˈɪlkʊl', 'abhi': 'ʌbʰˈiː', 'kabhi': 'kʌbʰˈiː', 'sabse': 'sˈʌbseː',
    'aksar': 'ˈʌksʌɾ', 'lagbhag': 'lˈʌɡbʰʌɡ', 'bahut': 'bʌhˈʊt', 'cheez': 'ciːz', 'cheezein': 'cˈiːzẽː',
    'chupchaap': 'cˈʊpcaːp', 'turant': 'tʊɾˈʌnt', 'aage': 'ˈaːɡeː', 'peeche': 'pˈiːceː', 'saamaan': 'saːmˈaːn',
}

# Hindi words in the Hinglish lessons (OVERRIDE keys count too). Everything else is read as English.
HINDI = set(OVERRIDE) | set('''
aa aakhir aakhri aam aata aate aati aaye aayega andaza apna apni baaki baari baatein bacha bachata bacha
badal badalna badalne badalta badalte badalti badla badlav badle badli badlo badhta badhte bada bade baj
ban bana banao banata banate banati banne bana banta bante banti bani bane barabar batata batati bhale
bhar bharta bharte bheja bheji bhejta bol bolta boojh chaho chala chalane chalata chalta chalte chalti
chalega chalegi chalne chalao chal chipak chipka chun chuno chillata daal daalta daalte dabao de dekhne
dekhoge dekhta dekhti dene deta dete deti dikhta dikhte dikhti dikhata dikhate dikhati dikhane dikhe
dikhega dikhne dikkat diya dobara doosra doosri dhoondh dhoondhta dhoondhte dhoondhti dhoondho doge der
ghante ghoomte ginti ginta ginte ginni haath hisaab hissa hisse hila hilta hokar hon hone hota hote hoti
hoga iska iske jaakar jaan jaanta jaata jaate jaati jaaye jaayega jaye jitni jod jodna jodne jodo jodta
jud judti kaat kaam kam kar karke karna karne karta karte karti karao khatam khol kho kiya kitna kitni
kitne koshish laakhon laane laga lagao lagane lagata lagta lagte le lekar leta lo lautate maana maane
maani maangi maangne maangoge maayne maths mana maujood mile mila milao milkar milta milti mili milega
nikal nikaal nikaalo nikalta nikalna pakad pakadte pakki pahunche pahunchta padna padhta padh padta pal
pas paas poochta poochne puchha purana purani raasta rakh rakhe rakhna rakhne rakho rakhta rakhti rakhi
rok ruk rukta sach sak sakein sakta sakte sakti samajh samjhe samjhao samjhi sambhal sanyog shuru
shuruaat sochta tay taaki taur takraye thoda thodi ulat ulta ulti unki uska uske uski uspar tumhara
tumhare tumne unpar usne usko usi humne iske jisne bachata yaad chhoti chhod band likha likhne likhi
likhte likhoge likh kehta dekhti dhoondh pehle hokar baat karao hatata hata kaunsi bane jinme
chalte milte karta kehte laga bacha dikhta badalta toota translate
'''.split()) - {'translate', 'maths', 'pas', 'ban', 'band', 'hon'}

CONS = [('chh', 'cʰ'), ('kh', 'kʰ'), ('gh', 'ɡʰ'), ('ch', 'c'), ('jh', 'ɟʰ'), ('th', 'tʰ'), ('dh', 'dʰ'),
        ('ph', 'pʰ'), ('bh', 'bʰ'), ('sh', 'ʃ'), ('k', 'k'), ('g', 'ɡ'), ('j', 'ɟ'), ('t', 't'), ('d', 'd'),
        ('n', 'n'), ('p', 'p'), ('b', 'b'), ('m', 'm'), ('y', 'j'), ('r', 'ɾ'), ('l', 'l'), ('v', 'ʋ'),
        ('w', 'ʋ'), ('s', 's'), ('h', 'h'), ('z', 'z'), ('f', 'f'), ('q', 'k'), ('x', 'ks'), ('c', 'k')]
VOW = [('aa', 'aː'), ('ee', 'iː'), ('ii', 'iː'), ('oo', 'uː'), ('ai', 'ɛː'), ('au', 'ɔː'), ('ei', 'eː'),
       ('a', 'ʌ'), ('i', 'ɪ'), ('u', 'ʊ'), ('e', 'eː'), ('o', 'oː')]


def hindi_word(w: str) -> str:
    """Romanised Hindi word -> IPA (espeak-ng Hindi style), stress on the first syllable."""
    w = w.lower()
    if w in OVERRIDE:
        return OVERRIDE[w]
    out, i, first = [], 0, True
    while i < len(w):
        for a, b in VOW:
            if w.startswith(a, i):
                end = i + len(a) == len(w)
                if end and a == 'a': b = 'aː'      # karta, sakta: a final 'a' is long
                if end and a == 'i': b = 'iː'      # bhi, wali
                out.append(('ˈ' if first else '') + b); first = False
                i += len(a); break
        else:
            for a, b in CONS:
                if w.startswith(a, i):
                    out.append(b); i += len(a); break
            else:
                i += 1
    return ''.join(out)


def phonemize(text: str, english) -> str:
    """english(str) -> phonemes for an English stretch (espeak en-us through Kokoro's tokenizer)."""
    parts, buf = [], []
    def flush():
        if buf:
            parts.append(english(' '.join(buf))); buf.clear()
    for tok in re.findall(r"[A-Za-z']+|[^A-Za-z'\s]+", text):
        word = tok.strip("'")
        if word.lower() in HINDI:
            flush(); parts.append(hindi_word(word))
        elif re.fullmatch(r'[.,!?;:]+', tok):
            flush(); parts.append(tok)
        else:
            buf.append(tok)
    flush()
    return re.sub(r'\s+([.,!?;:])', r'\1', ' '.join(p for p in parts if p)).strip()
