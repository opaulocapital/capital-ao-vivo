"""Junta as manchetes dos sites de economia em noticias.js (lido pelo index.html).
python noticias.py          uma vez
python noticias.py --loop   repete a cada 10 minutos
So titulo, data e link: a materia abre no site de origem."""
import html,json,os,re,sys,time,urllib.request,zlib
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timedelta,timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
AQUI=os.path.dirname(os.path.abspath(__file__));SAI=os.path.join(AQUI,"noticias.js")
# so sites de leitura livre: Valor, Folha e Gazeta do Povo sairam porque exigem assinatura
FONTES=[  # nome, feed, dominio aceito nos links, trechos aceitos no link (separados por |), fuso quando a data vem sem fuso
("Money Times","https://www.moneytimes.com.br/mercados/feed/","moneytimes.com.br","",-3),
("Seu Dinheiro","https://www.seudinheiro.com/feed/","seudinheiro.com","",-3),
("G1 Economia","https://g1.globo.com/rss/g1/economia/","globo.com","/economia/",0),
("Exame Invest","https://exame.com/invest/feed/","exame.com","/invest/",-3),
("Investing","https://br.investing.com/rss/news_25.rss","investing.com","",0),
("CNN Brasil","https://www.cnnbrasil.com.br/feed/","cnnbrasil.com.br","/economia/",-3),
("Poder360","https://www.poder360.com.br/feed/","poder360.com.br","/poder-economia/",-3),
("Agência Brasil","https://agenciabrasil.ebc.com.br/rss/economia/feed.xml","ebc.com.br","",-3)]
FONTES+=[("InfoMoney","https://www.infomoney.com.br/feed/?paged=%d"%n,"infomoney.com.br","/mercados/|/economia/|/onde-investir/|/minhas-financas/|/business/",-3) for n in range(1,6)]  # o feed traz 10 por pagina
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64)","Accept":"application/rss+xml, application/xml, text/xml, */*"}
def ler(f):
    nome,url,dom,trecho,fuso=f
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=15) as r: x=r.read(6_000_000)
        if x[:2]==b"\x1f\x8b": x=zlib.decompressobj(31).decompress(x,20_000_000)
        out=[]
        for i in ET.fromstring(x.strip()).iter("item"):
            t=re.sub(r"\s+"," ",re.sub(r"<[^>]+>","",html.unescape(i.findtext("title") or ""))).strip();l=(i.findtext("link") or "").strip().split("/*http")[-1];l=("http"+l if l.startswith("s://") or l.startswith("://") else l).replace("http://","https://",1);h=urlsplit(l).hostname or ""
            s=(i.findtext("pubDate") or "").strip()
            try: q=datetime.fromisoformat(s) if s[:4].isdigit() else parsedate_to_datetime(s)
            except Exception: continue
            q=q if q.tzinfo else q.replace(tzinfo=timezone(timedelta(hours=fuso)))
            if t and l.startswith("https://") and any(s in l for s in trecho.split("|")) and (h==dom or h.endswith("."+dom)): out.append({"f":nome,"t":t,"l":l,"d":q.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
        out.sort(key=lambda i:i["d"],reverse=True);return nome,out[:15],"" if out else "sem itens"
    except Exception as e: return nome,[],f"{type(e).__name__}: {e}"[:90]
PUBLICO=os.environ.get("PORTAL_PUBLICO")=="1"  # na internet nao republica cotacao do Yahoo
INDICES={} if PUBLICO else {"w-ibov":"%5EBVSP","w-ndx":"%5ENDX","w-spx":"%5EGSPC"}  # grafico de reserva, para quando o do TradingView nao abre
def indice(c):
    try:
        with urllib.request.urlopen(urllib.request.Request(f"https://query1.finance.yahoo.com/v8/finance/chart/{c}?range=1d&interval=5m",headers={"User-Agent":UA["User-Agent"]}),timeout=15) as r: j=json.load(r)["chart"]["result"][0]
        m=j["meta"];pts=[[h,round(v,2)] for h,v in zip(j["timestamp"],j["indicators"]["quote"][0]["close"]) if v]
        return {"v":m["regularMarketPrice"],"a":m["chartPreviousClose"],"h":m["regularMarketTime"],"p":pts} if len(pts)>1 else None
    except Exception as e: print("  indice",c,type(e).__name__);return None
def anteriores():
    try:
        with open(SAI,encoding="utf-8") as a: return json.loads(a.read().split("=",1)[1].strip().rstrip(";")).get("ind",{})
    except Exception: return {}
def rodar():
    with ThreadPoolExecutor(8) as p: R=list(p.map(ler,FONTES));ind={**({} if PUBLICO else anteriores()),**{k:v for k,v in zip(INDICES,p.map(indice,INDICES.values())) if v}}
    ja,itens=set(),[];velha=(datetime.now(timezone.utc)-timedelta(days=5)).strftime("%Y-%m-%dT%H:%M:%SZ");lim=(datetime.now(timezone.utc)+timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for i in sorted((i for _,l,_ in R for i in l),key=lambda i:i["d"],reverse=True):
        k=re.sub(r"\W+","",i["t"].lower())
        if k not in ja and velha<=i["d"]<=lim: ja.add(k);itens.append(i)
    for n,l,e in R: print(f"  {n}: {len(l)} noticias {e}")
    if not itens: print("Nenhuma noticia agora; mantive a lista anterior.");return
    tmp=SAI+".tmp"
    with open(tmp,"w",encoding="utf-8") as a: a.write("window.NOTICIAS="+json.dumps({"em":datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),"itens":itens,"ind":ind})+";")
    os.replace(tmp,SAI);print(datetime.now().strftime("%H:%M"),"atualizado:",len(itens),"noticias")
if __name__=="__main__":
    rodar()
    while "--loop" in sys.argv:
        time.sleep(600)
        try: rodar()
        except Exception as e: print("tento de novo em 10 minutos:",e)