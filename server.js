const http=require('http'),fs=require('fs'),crypto=require('crypto'),{DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(process.env.DB||'banco.db');
db.exec('CREATE TABLE IF NOT EXISTS salas(codigo TEXT PRIMARY KEY, estado TEXT)');
const rnd=n=>crypto.randomInt(n);
// ruas: nome,grupo,preço,custo da casa,aluguéis
const R=(n,g,p,c,...a)=>({t:'rua',n,g,p,c,a});
const E=n=>({t:'est',n,p:200}),C=n=>({t:'cia',n,p:150}),X=(t,n,v)=>({t,n,v});
const S=X('sorte','Sorte ou Revés');
const B=[X('inicio','Início'),R('Rua Porto Seguro',0,60,50,2,10,30,90,160,250),S,R('Rua Fernão Dias',0,60,50,4,20,60,180,320,450),X('imposto','Imposto de Renda',200),E('Estação Rodoviária de Cianorte'),
R('Rua José Bonifácio',1,100,50,6,30,90,270,400,550),S,R('Rua Afonso Pena',1,100,50,6,30,90,270,400,550),R('Rua Marechal Deodoro',1,120,50,8,40,100,300,450,600),X('visita','Prisão / Apenas Visitando'),
R('Avenida Bahia',2,140,100,10,50,150,450,625,750),C('Companhia de Energia'),R('Avenida Amazonas',2,140,100,10,50,150,450,625,750),R('Avenida Espírito Santo',2,160,100,12,60,180,500,700,900),E('Estação Parque Industrial'),
R('Avenida Mato Grosso',3,180,100,14,70,200,550,750,950),S,R('Avenida Piauí',3,180,100,14,70,200,550,750,950),R('Avenida São Paulo',3,200,100,16,80,220,600,800,1000),X('livre','Estacionamento Livre'),
R('Avenida Santa Catarina',4,220,150,18,90,250,700,875,1050),S,R('Avenida Maranhão',4,220,150,18,90,250,700,875,1050),R('Avenida Paraná',4,240,150,20,100,300,750,925,1100),E('Estação Centro Cívico'),
R('Avenida América',5,260,150,22,110,330,800,975,1150),R('Avenida Souza Naves',5,260,150,22,110,330,800,975,1150),C('Companhia de Água'),R('Avenida Paraíba',5,280,150,24,120,360,850,1025,1200),X('vaprisao','Vá para a Prisão'),
R('Avenida Santos Dumont',6,300,200,26,130,390,900,1100,1275),R('Avenida Allan Kardec',6,300,200,26,130,390,900,1100,1275),S,R('Avenida Rio Branco',6,320,200,28,150,450,1000,1200,1400),E('Estação ACISEP'),S,
R('Avenida Goiás',7,350,200,35,175,500,1100,1300,1500),X('imposto','Taxa de Luxo',100),R('Avenida Brasil',7,400,200,50,200,600,1400,1700,2000)];
// cartas: texto,tipo,valor
const $=(t,v)=>[`${v>0?'Receba':'Pague'} $ ${Math.abs(v)} ${t}`,'$',v];
const K=[['Avance até o Início e receba $ 200.','ir',0],['Vá diretamente para a prisão.','preso'],$('de dividendos.',100),$('de despesas administrativas.',-50),$('de restituição.',150),$('de manutenção.',-100),['Avance até a Avenida Brasil.','ir',39],$('de um investimento.',200),$('de seguro.',-75),$('de prêmio.',50),['Volte três casas.','volta'],['Avance até a próxima estação.','prox','est'],$('de uma venda.',100),$('de impostos.',-150),$('de juros.',50),$('de taxas.',-25),$('de bonificação.',200),$('de reparos.',-40),['Avance até a Avenida Goiás.','ir',37],$('de herança.',100),['Pague $ 50 por hotel.','por',[0,50]],['Pague $ 25 por casa.','por',[25,0]],$('de rendimentos.',75),$('de despesas jurídicas.',-100),$('de comissão.',50),['Avance até a próxima companhia.','prox','cia'],$('de participação nos lucros.',100),$('de despesas.',-60),['Saia da prisão gratuitamente. Guarde.','guarda','sair'],['Compra livre: adquira uma propriedade sem pagar. Guarde.','guarda','livre'],$('de retorno de investimento.',150),$('ao banco.',-100)];
const salas={},fluxos={};
for(const r of db.prepare('SELECT * FROM salas').all())salas[r.codigo]=JSON.parse(r.estado);
const log=(g,m)=>{g.log.unshift(m);g.log.length=Math.min(g.log.length,200)};
const grupo=g=>B.map((c,i)=>c.g===g?i:-1).filter(i=>i>=0);
const mono=(s,i)=>grupo(B[i].g).every(j=>s.props[j]?.d===s.props[i]?.d);
const casas=s=>Object.values(s.props).reduce((t,p)=>t+(p.h<5?p.h:0),0);
const hoteis=s=>Object.values(s.props).filter(p=>p.h==5).length;
function aluguel(s,i){const c=B[i],p=s.props[i];if(p.hip)return 0;if(c.t=='rua')return p.h?c.a[p.h]:c.a[0]*(mono(s,i)?2:1);
 const n=B.filter((x,j)=>x.t==c.t&&s.props[j]?.d==p.d).length;return c.t=='est'?25*2**(n-1):(s.dados[0]+s.dados[1])*(n==2?10:4)}
function paga(s,j,v,para){const p=s.j[j];if(p.s<v){s.dev={v,para};return log(s,`${p.nome} deve $ ${v}: venda, hipoteque ou declare falência.`)}
 p.s-=v;if(para!=null)s.j[para].s+=v;log(s,`${p.nome} pagou $ ${v}${para!=null?' para '+s.j[para].nome:' ao banco'}.`)}
function prende(s){const p=s.j[s.vez];p.pos=10;p.preso=1;p.tent=0;s.dupla=false;log(s,`${p.nome} foi para a prisão.`)}
function move(s,destino,frente=true){const p=s.j[s.vez];if(frente&&destino<p.pos){p.s+=200;log(s,`${p.nome} recebeu $ 200 pelo Início.`)}p.pos=destino;log(s,`${p.nome} parou em ${B[destino].n}.`);casa(s)}
function casa(s){const i=s.vez,p=s.j[i],c=B[p.pos],d=s.props[p.pos];s.fase='fim';
 if(c.p){if(!d)s.fase='comprar';else if(d.d!=i){const v=aluguel(s,p.pos);if(v)paga(s,i,v,d.d)}}
 else if(c.t=='imposto')paga(s,i,c.v);else if(c.t=='vaprisao')prende(s);
 else if(c.t=='sorte'){const n=s.baralho.shift(),[t,k,v]=K[n];s.carta=t;log(s,`${p.nome} tirou: ${t}`);
  if(k=='guarda'){p.cartas.push(n);return}s.baralho.push(n);
  if(k=='ir')move(s,v);else if(k=='preso')prende(s);else if(k=='volta')move(s,(p.pos+37)%40,false);
  else if(k=='prox'){let x=p.pos;do x=(x+1)%40;while(B[x].t!=v);move(s,x)}
  else if(k=='por'){let t=0;for(const q of Object.values(s.props))if(q.d==i)t+=q.h==5?v[1]:q.h*v[0];if(t)paga(s,i,t)}
  else if(v>0){p.s+=v}else paga(s,i,-v)}}
function passa(s){do s.vez=(s.vez+1)%3;while(s.j[s.vez].falido);s.fase='rolar';s.dupla=false;s.duplas=0;s.carta=null}
function acao(s,i,a,x){const p=s.j[i];
 if(a=='pronto'){if(s.fase!='espera')return;p.pronto=!p.pronto;
  if(s.j.length==3&&s.j.every(q=>q.pronto)){let l=[0,1,2];for(;;){const r=l.map(k=>{const v=rnd(6)+rnd(6)+2;log(s,`${s.j[k].nome} tirou ${v} para a ordem.`);return v}),m=Math.max(...r);l=l.filter((_,k)=>r[k]==m);if(l.length==1)break}
   const o=[0,1,2].map(k=>(l[0]+k)%3);s.ordem=o;s.vez=l[0];s.fase='rolar';log(s,`${s.j[s.vez].nome} começa.`)}return}
 if(['espera','acabou'].includes(s.fase))return;
 const q=s.props[x],c=B[x];
 if(['construir','vender','hipotecar','quitar'].includes(a)){if(!q||q.d!=i||p.falido)return;const g=c.t=='rua'?grupo(c.g):[],hs=g.map(j=>s.props[j]?.h||0),hip=Math.floor(c.p/2);
  if(a=='construir'){if(c.t!='rua'||s.vez!=i||s.dev||q.h>=5||!mono(s,x)||g.some(j=>s.props[j].hip)||q.h>Math.min(...hs)||p.s<c.c||(q.h<4?casas(s)>=32:hoteis(s)>=12))return;p.s-=c.c;q.h++;log(s,`${p.nome} construiu em ${c.n}.`)}
  if(a=='vender'){if(!q.h||q.h<Math.max(...hs))return;const n=q.h==5&&32-casas(s)<4?5:1;q.h-=n;p.s+=n*c.c/2;log(s,`${p.nome} vendeu construção em ${c.n}.`)}
  if(a=='hipotecar'){if(q.hip||hs.some(h=>h))return;q.hip=true;p.s+=hip;log(s,`${p.nome} hipotecou ${c.n}.`)}
  if(a=='quitar'){const v=Math.ceil(hip*11/10);if(!q.hip||s.dev||p.s<v)return;q.hip=false;p.s-=v;log(s,`${p.nome} quitou ${c.n}.`)}return}
 if(s.vez!=i)return;
 if(s.dev){const{v,para}=s.dev;if(a=='pagar'&&p.s>=v){s.dev=null;paga(s,i,v,para);if(s.mover){const t=s.mover;s.mover=0;move(s,(p.pos+t)%40)}}
  if(a=='falir'){for(const[k,d]of Object.entries(s.props))if(d.d==i){p.s+=(d.h*B[k].c||0)/2;d.h=0;if(para!=null)d.d=para;else delete s.props[k]}
   if(para!=null){s.j[para].s+=p.s;s.j[para].cartas.push(...p.cartas)}else s.baralho.push(...p.cartas);
   p.s=0;p.cartas=[];p.falido=true;s.dev=null;s.mover=0;log(s,`${p.nome} faliu.`);
   const v=s.j.filter(q=>!q.falido);if(v.length==1){s.fase='acabou';log(s,`PARABÉNS, ${v[0].nome}! Grande vencedor do Banco Acisep!`)}else passa(s)}return}
 const usa=k=>{const n=p.cartas.findIndex(n=>K[n][2]==k);if(n<0)return false;s.baralho.push(...p.cartas.splice(n,1));return true};
 if(a=='rolar'&&s.fase=='rolar'){const d=s.dados=[rnd(6)+1,rnd(6)+1],t=d[0]+d[1],dup=d[0]==d[1];s.carta=null;log(s,`${p.nome} lançou ${d[0]} + ${d[1]}.`);s.dupla=dup;
  if(p.preso){s.dupla=false;if(dup)p.preso=0;else if(++p.tent<3){s.fase='fim';return}else{p.preso=0;paga(s,i,50);if(s.dev){s.mover=t;s.fase='fim';return}}}
  else if(dup&&++s.duplas==3){prende(s);s.fase='fim';return}
  move(s,(p.pos+t)%40)}
 else if(a=='fianca'&&s.fase=='rolar'&&p.preso&&p.s>=50){p.preso=0;paga(s,i,50)}
 else if(a=='cartaSair'&&s.fase=='rolar'&&p.preso&&usa('sair'))p.preso=0;
 else if(['comprar','compraLivre','recusar'].includes(a)&&s.fase=='comprar'){const c=B[p.pos];
  if(a=='comprar'){if(p.s<c.p)return;p.s-=c.p}if(a=='compraLivre'&&!usa('livre'))return;
  if(a!='recusar'){s.props[p.pos]={d:i,h:0,hip:false};log(s,`${p.nome} adquiriu ${c.n}.`)}s.fase='fim'}
 else if(a=='fim'&&s.fase=='fim'){if(s.dupla&&!p.preso){s.fase='rolar';s.dupla=false}else passa(s)}}
function visao(cod){const s=salas[cod];return JSON.stringify({...s,baralho:undefined,B,cod,cartasTxt:K.map(k=>k[0]),j:s.j.map((p,i)=>({...p,token:undefined,on:(fluxos[cod]||[]).some(f=>f.i==i)}))})}
const envia=cod=>{for(const f of fluxos[cod]||[])f.res.write(`data: ${visao(cod)}\n\n`)};
const salva=c=>db.prepare('INSERT OR REPLACE INTO salas VALUES(?,?)').run(c,JSON.stringify(salas[c]));
function entra(s,nome,cor){if(s.j.length>=3||s.fase!='espera')throw'Sala cheia';if(s.j.some(p=>p.cor==cor))throw'Peão já escolhido, escolha outro';
 const token=crypto.randomUUID();s.j.push({nome:String(nome||'Jogador').slice(0,16),cor:['dourado','prateado','azul'].includes(cor)?cor:'azul',token,s:1500,pos:0,cartas:[],preso:0});return{token,i:s.j.length-1}}
http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
 if(u.pathname=='/eventos'){const c=u.searchParams.get('sala'),i=salas[c]?.j.findIndex(p=>p.token==u.searchParams.get('t'));if(!(i>=0)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});const f={i,res};(fluxos[c]||=[]).push(f);envia(c);
  const hb=setInterval(()=>res.write(':\n\n'),20000);return req.on('close',()=>{clearInterval(hb);fluxos[c]=fluxos[c].filter(y=>y!=f);envia(c)})}
 if(req.method=='POST'){let b='';req.on('data',d=>{b+=d;if(b.length>2000)req.destroy()});return req.on('end',()=>{try{const m=JSON.parse(b);let r={},c=String(m.sala||'').toUpperCase();
   if(u.pathname=='/criar'){c=crypto.randomBytes(3).toString('hex').toUpperCase();const baralho=[...Array(32).keys()];for(let i=31;i;i--){const k=rnd(i+1);[baralho[i],baralho[k]]=[baralho[k],baralho[i]]}
    salas[c]={fase:'espera',j:[],props:{},vez:0,dados:[1,1],log:[],baralho};r=entra(salas[c],m.nome,m.cor)}
   else{const s=salas[c];if(!s)throw'Sala não encontrada';if(u.pathname=='/entrar')r=entra(s,m.nome,m.cor);else{const i=s.j.findIndex(p=>p.token==m.token);if(i<0)throw'Sessão inválida';acao(s,i,m.a,m.x)}}
   salva(c);envia(c);res.end(JSON.stringify({...r,sala:c}))}catch(e){res.writeHead(400);res.end(JSON.stringify({erro:typeof e=='string'?e:'Pedido inválido'}))}})}
 const logo=u.pathname=='/logo.png';fs.readFile(__dirname+(logo?'/logo.png':'/index.html'),(e,d)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':logo?'image/png':'text/html; charset=utf-8'});res.end(d)})
}).listen(process.env.PORT||3000,()=>console.log('Banco Acisep no ar'));
