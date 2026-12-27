/* 33 purpose-built illustrations for Pulse. SVG-only; 0-based render(i).
   Diagrams are explanatory, never a statement about the user's real figures. */
(function(){
"use strict";
const B="#79b8ff",C="#81dcf0",G="#6fd100",Y="#e8bd65",R="#ff515d",M="#9bb3d0",L="#334b67",BG="#111f31";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const t=(x,y,s,c=M,size=12,anchor="middle",weight=550)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+c+'" font-size="'+size+'" font-weight="'+weight+'">'+esc(s)+'</text>';
const p=(d,c=B,w=1.5,cl="",fill="none")=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+fill+'" stroke-linecap="round" stroke-linejoin="round"'+(cl?' class="'+cl+'"':'')+'/>';
const rect=(x,y,w,h,c=L,fill=BG,r=5,cl="")=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+c+'" stroke-width="1.2"'+(cl?' class="'+cl+'"':'')+'/>';
const circ=(x,y,r,c=B,fill="none",cl="")=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="1.4" fill="'+fill+'"'+(cl?' class="'+cl+'"':'')+'/>';
const line=(x,y,X,Y,c=L,cl="")=>p("M"+x+" "+y+"L"+X+" "+Y,c,1.4,cl);
const arrow=(x,y,X,Y,c=B)=>{
 const a=Math.atan2(Y-y,X-x),xx=X-6*Math.cos(a),yy=Y-6*Math.sin(a),s=3.3;
 return line(x,y,X,Y,L)+p("M"+x+" "+y+"L"+X+" "+Y,c,1.4,"pi-flow")+p("M"+(xx+s*Math.sin(a))+" "+(yy-s*Math.cos(a))+"L"+X+" "+Y+"L"+(xx-s*Math.sin(a))+" "+(yy+s*Math.cos(a)),c,1.4)
};
const glow=(x,y,c=C)=>circ(x,y,3,c,c,"pi-beat");
const pill=(x,y,w,s,c=M)=>rect(x,y,w,19,L,"#172a40",5)+t(x+w/2,y+13,s,c,10.5);
const label=(x,s,c=M)=>t(x,81,s,c,13);
const frame=(x,w,c=L)=>rect(x,13,w,54,c,BG,7);
const group=(x,y,inside,cl="")=>'<g transform="translate('+x+' '+y+')"'+(cl?' class="'+cl+'"':'')+'>'+inside+'</g>';
const person=(x,y,c=B)=>group(x,y,circ(0,-8,5,c)+p("M-12 15v-5q0-10 12-10t12 10v5M-12 15H12",c,1.5));
const coin=(x,y,c=Y)=>group(x,y,circ(0,0,14,c,"none","pi-mark")+t(0,5,"₽",c,17,"middle",700));
const tag=(x,y,c=B)=>group(x,y,p("M-16 -9H4L17 4L4 17L-16 -3Z",c)+circ(-7,-3,2,c));
const cart=(x,y,c=B)=>group(x,y,p("M-17 -12h5l4 19h20l5-14h-29M-6 10h18",c)+circ(-4,15,2.4,c,c)+circ(10,15,2.4,c,c));
const target=(x,y,c=G)=>group(x,y,circ(0,0,16,c)+circ(0,0,9,c)+circ(0,0,2.8,c,c,"pi-beat")+p("M0 -21v7M21 0h-7M0 21v-7M-21 0h7",c));
const browser=(x,y,w=42,h=31,c=B)=>rect(x-w/2,y-h/2,w,h,c,"#15273b",3)+line(x-w/2,y-h/2+8,x+w/2,y-h/2+8,c)+circ(x-w/2+5,y-h/2+4,1.1,c,c)+circ(x-w/2+9,y-h/2+4,1.1,c,c)+line(x-w/2+7,y-h/2+15,x+w/2-7,y-h/2+15,c)+line(x-w/2+7,y-h/2+21,x+w/2-15,y-h/2+21,L);
const chat=(x,y,c=B)=>group(x,y,p("M-17 -11h34v20h-21l-8 7v-7h-5z",c,1.5,"","#15273b")+line(-10,-4,9,-4,c)+line(-10,2,4,2,c));
const doc=(x,y,c=B)=>group(x,y,p("M-13 -17H5l8 8v26h-26zM5 -17v8h8M-7 -2h14M-7 4h14M-7 10h9",c,1.5,"","#15273b"));
const clock=(x,y,c=B)=>group(x,y,circ(0,0,15,c)+p("M0 -11V0l8 5",c,1.6)+circ(0,0,1.8,c,c));
const check=(x,y,c=G)=>group(x,y,circ(0,0,15,c,"#172b27")+p("M-7 0l5 5L8 -6",c,2,"pi-mark"));
const calendar=(x,y,c=B)=>group(x,y,rect(-18,-16,36,32,c,"#15273b",4)+line(-18,-6,18,-6,c)+line(-9,-20,-9,-11,c)+line(9,-20,9,-11,c)+[[-11,1],[0,1],[11,1],[-11,9],[0,9],[11,9]].map(([X,Y])=>rect(X-2,Y-2,4,4,c,c,1)).join(""));
const search=(x,y,c=B)=>group(x,y,circ(-3,-3,12,c)+p("M6 6l12 12",c,2));
const mail=(x,y,c=B)=>group(x,y,rect(-18,-12,36,24,c,"#15273b",4)+p("M-16 -10L0 2l16-12M-16 10L-6 0M16 10L6 0",c));
const phone=(x,y,c=B)=>group(x,y,p("M-12 -17l9 1 4 9-5 5q5 8 12 10l5-5 9 4 1 9q-8 8-24-4t-15-24z",c,1.5,"","#15273b"));
const star=(x,y,c=Y,r=12)=>{let a=[];for(let i=0;i<10;i++){let Rr=i%2?r*.42:r,A=-Math.PI/2+i*Math.PI/5;a.push([x+Rr*Math.cos(A),y+Rr*Math.sin(A)])}return p("M"+a.map(v=>v.join(",")).join("L")+"Z",c,1.3,"","#24333c")};
const shield=(x,y,c=G)=>group(x,y,p("M0 -18l17 6v14Q14 15 0 21Q-14 15 -17 2v-14z",c,1.6,"","#152927")+p("M-7 1l5 5L8 -5",c,2,"pi-mark"));
const ad=(x,y,c=B)=>group(x,y,p("M-17 -7h9l22-10v29L-8 4h-9zM-8 4l5 13h8L1 7",c,1.5,"","#15273b")+p("M19 -8l6 -5M21 0h8M19 8l6 5",c,1.4,"pi-mark"));
const gear=(x,y,c=B)=>group(x,y,circ(0,0,15,c)+circ(0,0,5,c)+Array.from({length:8},(_,i)=>{let a=i*Math.PI/4;return p("M"+(15*Math.cos(a))+" "+(15*Math.sin(a))+"L"+(20*Math.cos(a))+" "+(20*Math.sin(a)),c,2)}).join(""));
const bars=(x,y,heights,w=12,gap=8,c=B)=>heights.map((v,i)=>rect(x+i*(w+gap),y-v,w,v,i===heights.indexOf(Math.max(...heights))?C:c,i===heights.indexOf(Math.max(...heights))?"#246184":"#203b57",2,i===heights.indexOf(Math.max(...heights))?"pi-mark":"")).join("")+line(x-4,y,x+heights.length*(w+gap)-gap+5,y,L);
const minus=(x,y,c=M)=>line(x-7,y,x+7,y,c);
const equals=(x,y,c=M)=>line(x-7,y-3,x+7,y-3,c)+line(x-7,y+3,x+7,y+3,c);
const divide=(x,y,c=M)=>minus(x,y,c)+circ(x,y-6,1.6,c,c)+circ(x,y+6,1.6,c,c);
const plus=(x,y,c=M)=>minus(x,y,c)+line(x,y-7,x,y+7,c);
const tile=(x,w,icon,s,c=M)=>frame(x,w)+icon+label(x+w/2,s,c);
const cols=(labels,icons,colors=[])=>{
 const n=labels.length, gap=n===4?18:28, w=(344-(n-1)*gap)/n,xs=Array.from({length:n},(_,i)=>8+i*(w+gap));
 return xs.map((x,i)=>tile(x,w,icons[i](x+w/2,40),labels[i],colors[i])+ (i<n-1?arrow(x+w+3,40,x+w+gap-3,40):"")).join("");
};
const titles=[
 "Что, как и зачем купить","Чем вы отличаетесь","Спрос по товарам","Маржинальность","Присутствие в интернете",
 "Удобный путь заказа","Актуальная информация","Доверие к компании","Поток новых клиентов","Продвижение",
 "Каналы привлечения","План продвижения","Источники клиентов","Стоимость привлечения","Окупаемость рекламы","Учёт обращений по каналам",
 "Учёт всех обращений","Скорость ответа","Причины отказов","Конверсия в заказы","Клиентская база","Связь с клиентами","Повторные покупки","Обратная связь",
 "План рабочей недели","Распределение задач","Порядок работы","Автоматизация","Искусственный интеллект","Учёт денег","Чистая прибыль","Кассовый разрыв","Финансовый резерв"
];
const scenes=[
 // 1 offer: what / how / why
 ()=>cols(["Что","Как","Зачем"],[tag,cart,target],[M,M,G]),
 // 2 differentiation: shared traits versus distinguishing value
 ()=>frame(9,115)+browser(67,36,64,28)+label(67,"Конкуренты")+arrow(128,40,153,40)+frame(158,194,C)+rect(169,22,82,36,B,"#17324c",5)+t(210,37,"Ваше",C,12)+t(210,51,"предложение",C,11)+star(299,40,Y,19)+label(255,"Особенность",Y)+glow(324,24,Y),
 // 3 assortment: schematic demand bars
 ()=>tag(36,38)+arrow(64,39,86,39)+bars(96,65,[18,38,28,47],16,11)+t(146,15,"Спрос",C,11)+arrow(205,39,229,39)+rect(236,19,114,42,B,"#14314a",6)+t(293,37,"Выбор",C,13)+t(293,52,"ассортимента",M,11)+label(36,"Товары")+label(147,"Позиции")+label(293,"Фокус",G),
 // 4 margin: revenue minus costs, margin in result
 ()=>frame(8,94)+coin(55,40,Y)+label(55,"Выручка")+minus(114,40)+frame(126,94)+doc(173,40,R)+label(173,"Затраты")+equals(233,40)+frame(246,106,G)+coin(299,40,G)+label(299,"Маржа",G),
 // 5 internet presence
 ()=>browser(65,40,82,42,C)+label(65,"Сайт / страница")+arrow(111,39,155,39)+search(177,38,C)+label(177,"Поиск")+arrow(201,39,251,39)+person(285,42,G)+label(285,"Клиент",G)+glow(309,35,G),
 // 6 ease of order
 ()=>cols(["Связаться","Цена","Заказать"],[chat,coin,cart],[M,Y,G]),
 // 7 updating
 ()=>frame(8,92)+coin(54,39)+label(54,"Цены")+frame(108,92)+tag(154,35)+label(154,"Ассортимент")+frame(208,92)+phone(254,39)+label(254,"Контакты")+arrow(301,41,326,41)+check(339,40,G)+p("M18 7H290",C,1.3,"pi-flow"),
 // 8 trust
 ()=>frame(8,108)+[37,62,87].map(x=>star(x,39,Y,10)).join("")+label(62,"Отзывы")+arrow(120,39,151,39)+doc(180,39,C)+label(180,"Кейсы")+arrow(205,39,246,39)+shield(294,38,G)+label(294,"Доверие",G),
 // 9 customer flow
 ()=>p("M10 26H104Q144 26 180 40T350 54",L,1.5)+p("M10 40H350",C,1.6,"pi-flow")+p("M10 54H104Q144 54 180 40T350 26",L,1.5)+[29,83,137].map((x,i)=>person(x,40,B)).join("")+arrow(161,40,220,40)+[251,299,341].map(x=>person(x,40,G)).join("")+label(86,"Новые клиенты")+label(295,"Регулярный поток",G),
 // 10 promotion
 ()=>ad(48,43,C)+label(48,"Продвижение")+arrow(78,39,127,39)+rect(135,17,89,44,L,"#14273e")+p("M145 48l16-13 12 5 18-14 20 9",C,1.8,"pi-mark")+label(179,"Охват")+arrow(230,39,270,39)+person(307,40,G)+label(307,"Клиент",G),
 // 11 channels
 ()=>[["Поиск",search,21],["Соцсети",chat,48],["Реклама",ad,75]].map(([s,f,y])=>group(42,y,f(0,0,B))+t(76,y+4,s,M,10.5,"start")+arrow(140,y,237,48)).join("")+frame(242,109,C)+person(297,30,G)+t(297,60,"Клиенты",G,11)+glow(328,29,C),
 // 12 promotion plan
 ()=>calendar(41,40,C)+label(41,"План")+arrow(65,39,100,39)+line(113,44,344,44,C)+[133,196,259,323].map((x,i)=>circ(x,44,4,B,B,"pi-beat")+line(x,44,x,24,L)+pill(x-22,15,44,["Цель","Канал","Срок","Итог"][i],i===3?G:C)).join("")+label(229,"Последовательность"),
 // 13 analytics attribution
 ()=>[["Поиск",19],["Реклама",43],["Рекоменд.",67]].map(([s,y])=>pill(9,y-9,84,s)+arrow(95,y,161,42)).join("")+frame(163,92,C)+tag(209,36,C)+label(209,"Источник")+arrow(259,40,285,40)+bars(291,64,[21,35,27],12,5)+label(319,"Анализ",G),
 // 14 CPA: investment / customer = cost
 ()=>frame(8,96)+coin(56,40,Y)+label(56,"Вложения")+divide(119,40)+frame(134,93)+[158,181,204].map(x=>person(x,40,B)).join("")+label(180,"Клиенты")+equals(242,40)+frame(257,95,G)+person(285,40,G)+t(322,44,"₽",Y,19)+label(305,"За клиента",G),
 // 15 ad return
 ()=>coin(38,40,Y)+label(38,"Вложения")+arrow(58,40,123,40)+cart(150,39,C)+label(150,"Продажи")+arrow(176,40,221,40)+frame(227,124,G)+p("M242 52l21-12 17 5 20-20 29 5",G,2,"pi-mark")+glow(329,30,G)+label(289,"Отдача",G),
 // 16 capture inquiries by channel
 ()=>[["Поиск",18],["Реклама",42],["Соцсети",66]].map(([s,y],i)=>pill(10,y-9,84,s)+arrow(97,y,131,y)+bars(142,y+8,[6+i*2,9+i*2,13+i*2],15,7)+arrow(208,y,263,42)).join("")+doc(300,39,C)+label(300,"Учёт",G),
 // 17 calls / messages / forms into CRM
 ()=>[phone(38,20,B),chat(38,48,B),doc(38,77,B)].join("")+[["Звонок",20],["Сообщение",48],["Заявка",77]].map(([str,y])=>t(66,y+4,str,M,10.5,"start")+arrow(134,y,236,48)).join("")+frame(242,110,C)+rect(258,24,78,32,C,"#17354a",4)+t(297,45,"CRM",C,17,"middle",700)+label(297,"Все обращения",G),
 // 18 response speed
 ()=>chat(39,40,B)+label(39,"Запрос")+arrow(64,40,111,40)+clock(141,40,Y)+label(141,"Время ответа")+arrow(161,40,217,40)+chat(248,40,G)+label(248,"Ответ",G)+arrow(271,40,306,40,G)+check(329,38,G),
 // 19 why no
 ()=>person(34,40,B)+label(34,"Клиент")+arrow(56,40,92,40)+rect(99,24,74,34,R,"#302534",5)+t(136,45,"Отказ",R,12)+[["Цена",20],["Срок",46],["Условия",72]].map(([s,y])=>arrow(176,41,215,y)+pill(222,y-9,79,s)).join("")+search(331,43,C)+glow(337,64,C),
 // 20 lead->order funnel, success highlighted
 ()=>p("M14 18H93L119 31H175L201 40H241V56H201L175 65H119L93 78H14Z",B,1.4,"","#172e45")+[29,52,75].map(x=>person(x,47,B)).join("")+p("M102 48H233",C,1.5,"pi-flow")+arrow(247,48,282,48,G)+cart(309,47,G)+t(52,15,"Обращения",M,11)+t(151,19,"Продажи",M,11)+label(310,"Заказы",G),
 // 21 clients and history
 ()=>frame(8,118)+person(37,39,C)+t(67,32,"Контакт",M,11,"start")+line(66,39,113,39,L)+line(66,47,105,47,L)+label(67,"Клиентская база")+arrow(130,40,159,40)+frame(163,189,C)+line(180,42,335,42,C,"pi-flow")+[190,255,324].map((x,i)=>circ(x,42,4,C,C,"pi-beat")+t(x,29,["Обращение","Заказ","История"][i],M,10.5)).join("")+label(258,"История покупок",G),
 // 22 keep in touch
 ()=>person(37,40,B)+label(37,"Клиент")+arrow(60,40,112,40)+calendar(139,40,C)+label(139,"Контакт в план")+arrow(162,40,213,40)+mail(242,40,C)+label(242,"Сообщение")+arrow(263,40,305,40,G)+person(329,40,G)+label(329,"Связь",G),
 // 23 repeat sales cycle
 ()=>cart(57,41,B)+label(57,"Покупка")+arrow(80,40,147,40)+person(175,41,C)+label(175,"Клиент")+arrow(197,40,267,40)+cart(299,41,G)+label(299,"Повтор",G)+p("M299 18V8H57v10",G,1.4,"pi-flow")+p("M52 13l5 6 5-6",G),
 // 24 collect feedback
 ()=>person(37,41,B)+label(37,"Клиент")+arrow(60,40,109,40)+[132,155,178,201,224].map(x=>star(x,39,Y,10)).join("")+label(178,"Оценка")+arrow(238,40,282,40)+chat(312,41,C)+label(312,"Отзыв",G),
 // 25 plan the week
 ()=>{const xs=[9,78,147,216,285],days=["Пн","Вт","Ср","Чт","Пт"];return xs.map((x,i)=>rect(x,12,65,57,L,"#14253c",4)+t(x+32,27,days[i],C,12)+rect(x+8,33,49,8,i===2?G:B,i===2?"#275833":"#26496c",2,i===2?"pi-mark":"")+rect(x+8,45,38-(i%3)*7,8,L,"#233952",2)+line(x+8,60,x+48,60,L)).join("")+t(180,83,"Рабочая неделя",M,12)},
 // 26 delegation
 ()=>frame(8,90)+person(53,38,C)+label(53,"Владелец")+[20,47,75].map(y=>arrow(102,40,183,y)).join("")+[["Сам",20],["Команда",47],["Подрядчик",75]].map(([s,y])=>person(201,y,B)+t(228,y+3,s,M,11,"start")+arrow(286,y,322,y)+circ(337,y,6,G,"#163627","pi-mark")).join(""),
 // 27 workflow
 ()=>cols(["Запрос","Заказ","Работа","Готово"],[chat,doc,gear,check],[B,M,C,G]),
 // 28 repetitive operations => automation
 ()=>[23,51,79].map(x=>doc(x,38,B)).join("")+label(51,"Повторения")+arrow(99,39,151,39)+gear(180,39,C)+p("M159 15a29 29 0 0 1 43 2M200 12l3 6-7 1",C,1.4,"pi-flow")+label(180,"Автоматизация")+arrow(205,39,268,39,G)+check(303,39,G)+label(303,"Выполнено",G),
 // 29 AI: prompt -> assistant -> structured result
 ()=>chat(42,40,B)+label(42,"Задача")+arrow(64,40,130,40)+frame(135,92,C)+group(181,40,p("M-18 -9v-9h9M9 -18h9v9M18 9v9h-9M-9 18h-9V9",R,2)+circ(-6,-3,2,C,C)+circ(6,-3,2,C,C)+p("M-5 7h10",C,1.5))+label(181,"Онлайн",C)+arrow(231,40,282,40)+doc(311,40,G)+label(311,"Результат",G),
 // 30 financial accounting
 ()=>coin(27,22,G)+t(52,26,"Доходы",G,11,"start")+coin(27,67,R)+t(52,71,"Расходы",R,11,"start")+arrow(116,22,177,43,G)+arrow(116,67,177,43,R)+frame(183,167,C)+rect(198,24,136,30,L,"#152c44",3)+line(198,34,334,34,L)+line(243,24,243,54,L)+line(288,24,288,54,L)+[210,254,300].map(x=>line(x,40,x+17,40,G)+line(x,47,x+17,47,R)).join("")+label(266,"Учёт денег",C),
 // 31 net profit
 ()=>frame(9,92)+coin(55,40,G)+label(55,"Доходы",G)+minus(115,40)+frame(128,92)+coin(174,40,R)+label(174,"Расходы",R)+equals(234,40)+frame(247,105,G)+coin(299,40,G)+label(299,"Прибыль",G),
 // 32 cash gap graph
 ()=>rect(8,10,344,64,L,"#14253a",5)+line(22,44,339,44,M)+p("M24 28L78 23L126 34L171 61L215 65L272 35L334 19L334 44H24Z","none",0,"","#1b3c58")+p("M128 44L171 61L215 65L254 44Z","none",0,"","#523143")+line(22,44,339,44,Y,"pi-flow")+p("M24 28L78 23L126 34L171 61L215 65L272 35L334 19",C,2,"pi-mark")+circ(215,65,3.8,R,R,"pi-beat")+t(215,82,"Кассовый разрыв",R,11.5)+t(327,38,"Время",M,10,"end"),
 // 33 financial reserve
 ()=>coin(45,40,Y)+label(45,"Поступления")+arrow(65,40,112,40)+frame(119,122,G)+[0,1,2,3].map(i=>rect(139,54-i*8,78,7,G,i===3?"#497e29":"#244329",2,i===3?"pi-mark":"")).join("")+label(180,"Резерв",G)+arrow(245,40,278,40,G)+shield(316,39,G)+label(316,"Защита",G)
];
function render(i){
 i=Number(i);if(!Number.isInteger(i)||i<0||i>=scenes.length)return "";
 const id="pulseGrid"+i;
 return '<div class="pulse-question-illustration" style="width:100%;margin:2px 0 16px;overflow:hidden;border:1px solid #293d57;border-radius:12px;background:#0e1b2c">'
 +'<svg viewBox="0 0 360 96" role="img" aria-label="'+esc(titles[i])+'" style="display:block;width:100%;height:auto;max-height:144px;font-family:inherit" xmlns="http://www.w3.org/2000/svg"><title>'+esc(titles[i])+'</title><defs><pattern id="'+id+'" width="18" height="16" patternUnits="userSpaceOnUse"><path d="M18 0H0V16" stroke="#1b3148" fill="none" stroke-width=".55"/></pattern></defs>'
 +'<style>.pulse-question-illustration .pi-flow{stroke-dasharray:3 5;animation:piFlow 1.45s linear infinite}.pulse-question-illustration .pi-beat{animation:piBeat 1.8s ease-in-out infinite}.pulse-question-illustration .pi-mark{animation:piMark 2.45s ease-in-out infinite}@keyframes piFlow{to{stroke-dashoffset:-16}}@keyframes piBeat{0%,100%{opacity:.55}50%{opacity:1}}@keyframes piMark{0%,100%{opacity:.68}50%{opacity:1}}@media(prefers-reduced-motion:reduce){.pulse-question-illustration .pi-flow,.pulse-question-illustration .pi-beat,.pulse-question-illustration .pi-mark{animation:none}}</style>'
 +'<rect width="360" height="96" fill="url(#'+id+')"/>'+scenes[i]()+'</svg></div>';
}
window.PulseIllustration={render};
})();