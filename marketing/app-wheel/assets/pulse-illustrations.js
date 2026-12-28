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
// Layout grid: all icons stay in the 10–66 px band; captions in 72–88 px.
// Connectors use reserved gutters. No numerical data about the user is implied.
const cap=(x,s,c=M,size=13)=>t(x,81,s,c,size,"middle",600);
const iconAt=(f,x,y,c=B,k=.85)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+f(0,0,c)+'</g>';
const block=(x,w,f,s,c=C,k=.85)=>rect(x,10,w,56,L,"#122337",7)+iconAt(f,x+w/2,38,c,k)+cap(x+w/2,s,c);
const gutter=(x1,x2,y=38,c=B)=>arrow(x1+2,y,x2-2,y,c);
const flow=(items)=>{const n=items.length,w=n===4?76:98,start=n===4?8:9,step=n===4?89:122.5;return items.map(([name,fn,c,k],i)=>{const x=start+i*step;return block(x,w,fn,name,c,k??.85)+(i<n-1?gutter(x+w,x+step,38,items[i+1][2]||B):"")}).join("")};
const gridCard=(x,y,w,h,c=L)=>rect(x,y,w,h,c,"#13263b",7);
const chip=(x,y,w,caption,c=M)=>rect(x,y-10,w,20,L,"#172a40",5)+t(x+w/2,y+4,caption,c,12,"middle",600);
const branchIn=(labels,rightLabel,rightIcon)=>{const ys=[18,48,78],x=10,w=110,hub=185;
 return labels.map(([caption,c],i)=>chip(x,ys[i],w,caption,c)+p("M122 "+ys[i]+"H165Q"+hub+" "+ys[i]+" "+hub+" 48",L,1.3)+p("M122 "+ys[i]+"H165Q"+hub+" "+ys[i]+" "+hub+" 48",c||B,1.4,"pi-flow")).join("")+circ(hub,48,3,C,C,"pi-beat")+arrow(hub+5,48,226,48,C)+gridCard(230,10,120,56,C)+iconAt(rightIcon,290,38,G,.86)+cap(290,rightLabel,G)
};
const monoBars=(x,y,vals,w=98,c=B)=>vals.map((v,i)=>rect(x,y+i*19,w,10,L,"#192d45",3)+rect(x,y+i*19,v,10,i===vals.indexOf(Math.max(...vals))?C:c,i===vals.indexOf(Math.max(...vals))?"#407fab":"#254d70",3,i===vals.indexOf(Math.max(...vals))?"pi-mark":"")).join("");
const docRows=(x,y,c=C)=>rect(x,y,77,34,L,"#172c44",4)+[0,1,2].map(i=>line(x+8,y+9+i*8,x+64-i*6,y+9+i*8,i===0?c:L)).join("");
const smallCheck=(x,y,c=G)=>circ(x,y,7,c,"#162931")+p("M"+(x-3)+" "+y+"l2 2 4-5",c,1.5);
const cross=(x,y,c=R)=>circ(x,y,8,c,"#282132")+p("M"+(x-3)+" "+(y-3)+"l6 6m0-6-6 6",c,1.5);
const online=(x,y)=>group(x,y,p("M-18 -9v-9h9M9 -18h9v9M18 9v9h-9M-9 18h-9V9",R,2.4)+circ(-6,-3,2,C,C)+circ(6,-3,2,C,C)+p("M-5 7h10",C,1.5));
const bank=(x,y,c=G)=>group(x,y,rect(-19,-16,38,32,c,"#172c35",4)+[[-12,8],[-12,0],[-12,-8]].map(([X,Y])=>rect(X,Y,24,5,c,"#315747",1)).join(""));
const titles=[
 "Что, как и зачем купить","Чем отличается предложение","Спрос по товарам и услугам","Маржинальность отдельных позиций","Информация о товарах и услугах в интернете",
 "Простой путь к заказу","Все сведения актуальны","Доказательства качества","Регулярный приток новых клиентов","Постоянные действия по продвижению",
 "Несколько независимых каналов","План продвижения заранее","Источник каждого клиента","Стоимость привлечения одного клиента","Окупаемость рекламных вложений","Количество обращений по каждому каналу",
 "Все звонки, сообщения и заявки в одной системе","Своевременный ответ","Выяснение причин отказа","Доля обращений, ставших заказами","Единая клиентская база и история покупок","Регулярная связь с покупателями","Частота и причины повторных покупок","Удовлетворённость клиента",
 "Запланированная рабочая неделя","Что делать самому и что делегировать","Понятный порядок исполнения заказа","Автоматизация повторяющейся работы","ИИ помогает с задачами и решениями","Финансовая модель: доходы, расходы и распределение средств","Прибыль после вычета всех расходов","Прогноз и предотвращение кассового разрыва","Резерв при снижении доходов"
];
const scenes=[
 // 1. Three questions to be answered by an understandable offer.
 ()=>flow([["Что купить",tag,C],["Как купить",cart,C],["Зачем",target,C]]),
 // 2. Compare relevant value dimensions (schematic, not a result).
 ()=>[["Цена",coin,C],["Качество",star,C],["Удобство",check,C]].map(([s,f,c],i)=>{const x=9+122.5*i;return gridCard(x,10,98,56,c)+iconAt(f,x+49,23,c,.52)+rect(x+15,40,67,6,L,"#203b57",2)+rect(x+15,40,[45,28,40][i],6,B,"#2b567d",2)+rect(x+15,51,67,6,L,"#203b57",2)+rect(x+15,51,[30,49,58][i],6,c,"#365c59",2,"pi-mark")+cap(x+49,s,c)}).join("")+p("M119 38h10M242 38h10",M,1.4,"pi-mark"),
 // 3. Merchandise display comparing relative demand.
 ()=>[9,130,251].map((x,i)=>{const count=[2,6,3][i],w=98;return gridCard(x,10,w,56)+Array.from({length:count},(_,j)=>{const xx=x+17+(j%3)*23,yy=45-Math.floor(j/3)*21;return rect(xx,yy,18,16,C,"#254d70",2)+line(xx+3,yy+5,xx+15,yy+5,C)}).join("")+line(x+9,62,x+w-9,62,L)+cap(x+w/2,["Товар А","Товар Б","Товар В"][i],M)}).join(""),
 // 4. Per-position margin: direct costs and retained part, not total business profit.
 ()=>block(8,96,coin,"Цена",C)+minus(118,38,C)+gridCard(132,10,94,56)+[["Материалы",21],["Работа",38],["Доставка",55]].map(([s,y])=>circ(140,y,2,R,R)+t(149,y+4,s,M,10.5,"start")).join("")+cap(179,"Затраты",M)+equals(240,38,C)+block(254,98,coin,"Прибыль",G),
 // 5. Client finds the actual offer online.
 ()=>[["Лендинг",(x,y,c)=>browser(x,y,52,34,c)+rect(x-9,y+7,18,5,c,"#254d70",2)],["Сайт",(x,y,c)=>browser(x,y,52,34,c)+line(x-9,y-7,x-9,y+13,c)+line(x-4,y+1,x+18,y+1,c)+line(x-4,y+7,x+14,y+7,c)],["Магазин",(x,y,c)=>{return browser(x,y,53,35,c)+iconAt(cart,x,y+4,c,.60)}]].map(([s,f],i)=>block(9+122.5*i,98,f,s,C,.85)).join(""),
 // 6. Three distinct steps without obstacles.
 ()=>[["Телефон",phone],["Почта",mail],["Заявка",(x,y,c)=>browser(x,y,48,35,c)+rect(x-10,y+6,20,6,c,"#254d70",2)],["Чат",chat]].map(([s,f],i)=>{const x=8+i*89;return gridCard(x,10,76,56)+iconAt(f,x+38,38,C,.8)+cap(x+38,s,C,13)}).join(""),
 // 7. Check the four categories independently, including work terms.
 ()=>[["Цены",coin],["Товары",tag],["Контакты",phone],["Условия",doc]].map(([s,f],i)=>{const x=8+i*89;return gridCard(x,10,76,56)+iconAt(f,x+38,34,C,.7)+smallCheck(x+63,19)+cap(x+38,s,M,12)}).join(""),
 // 8. Alternative kinds of evidence that a visitor can see.
 ()=>[["Отзывы",chat],["Примеры",doc],["Результаты",(x,y,c)=>group(x,y,bars(-22,13,[13,23,31],11,6,c))]].map(([s,f],i)=>{const x=9+122.5*i;return block(x,98,f,s,C,.82)+smallCheck(x+84,19,G)}).join(""),
 // 9. New clients over successive days, no converging lines through people.
 ()=>p("M25 61H335",L,1.4)+Array.from({length:7},(_,i)=>{const x=25+i*51.5;return iconAt(person,x-6,33,C,.69)+t(x+5,29,"+"+[2,5,3,1,7,4,2][i],G,12,"start",650)+circ(x,61,3,C,C,"pi-beat")+t(x,81,["Пн","Вт","Ср","Чт","Пт","Сб","Вс"][i],M,12,"middle",600)}).join("")+p("M25 61H335",C,1.3,"pi-flow"),
 // 10. Try two promotion paths, observe failure and success.
 ()=>gridCard(8,10,85,76)+iconAt(ad,50,37,C,.78)+t(50,72,"Продвижение",M,11)+p("M96 48H122M122 22V72",L,1.5)+arrow(125,22,157,22,R)+arrow(125,72,157,72,G)+chip(160,22,102,"Способ 1",C)+chip(160,72,102,"Способ 2",C)+arrow(265,22,292,22,R)+arrow(265,72,292,72,G)+cross(311,22,R)+smallCheck(311,72,G)+t(331,26,"Нет",R,11)+t(331,76,"Да",G,11),
 // 11. Independent sources flow to a shared result.
 ()=>branchIn([["Поиск",B],["Соцсети",C],["Реклама",Y]],"Клиенты",person),
 // 12. Plan steps ahead on a calendar, not just results.
 ()=>flow([["Цель",target,C,.75],["Бюджет",coin,C,.8],["Срок",calendar,C,.75],["Результат",check,C,.78]]),
 // 13. Three independently tracked sources over time.
 ()=>gridCard(8,7,344,59)+[21,35,49].map(y=>line(19,y,341,y,L)).join("")+p("M19 58L62 55L105 48L148 45L191 34L234 25L277 16L341 11",B,2,"pi-mark")+p("M19 32L62 30L105 33L148 31L191 32L234 30L277 33L341 31",Y,2)+p("M19 51L62 50L105 52L148 50L191 51L234 49L277 52L341 50",C,2)+[["Поиск",B,15],["Реклама",Y,111],["Рекомендации",C,219]].map(([s,c,x])=>line(x,80,x+15,80,c)+t(x+20,84,s,M,12,"start",600)).join(""),
 // 14. Correct formula: investments divided by new customers.
 ()=>block(8,96,coin,"Вложения",Y)+divide(118,38,C)+gridCard(132,10,94,56)+[154,179,204].map(x=>iconAt(person,x,38,B,.57)).join("")+cap(179,"Новые клиенты",M,12)+equals(240,38,C)+rect(254,10,98,56,L,"#122337",7)+iconAt(coin,303,38,G,.85)+cap(303,"Юнит-экономика",G,11.3),
 // 15. Compare net return: one outcome positive, one negative.
 ()=>gridCard(8,10,88,56)+iconAt(coin,52,38,Y)+cap(52,"Вложения",Y)+p("M99 38H121Q136 38 136 24H157M121 38Q136 38 136 61H157",L,1.5)+arrow(137,24,155,24,G)+arrow(137,61,155,61,R)+rect(160,10,190,29,G,"#18382f",5)+iconAt(person,178,24,G,.42)+t(198,29,"Клиенты",G,13,"start",650)+smallCheck(333,24,G)+rect(160,47,190,29,R,"#322534",5)+iconAt(person,178,61,R,.42)+t(198,66,"Отказы",R,13,"start",650)+cross(333,61,R),
 // 16. Explicit count of inquiries for each separate channel (no fictional values).
 ()=>t(221,18,"Обращения по каналу",C,12,"middle",650)+[["Поиск",64],["Реклама",130],["Соцсети",98]].map(([s,v],i)=>{const y=34+i*21;return t(10,y+4,s,M,12,"start",600)+rect(106,y-6,239,12,L,"#192d45",4)+rect(106,y-6,v*1.65,12,i===1?C:B,i===1?"#407fab":"#254d70",4,i===1?"pi-mark":"")}).join(""),
 // 17. Separate kinds of incoming request are recorded in CRM.
 ()=>{const ys=[18,48,78];return [["Звонки","Сообщения","Email"],["Заявки","Заказы","Рекомендации"]].map((ss,side)=>ss.map((s,i)=>{const y=ys[i];return chip(side?252:8,y,100,s,C)+(side?arrow(249,y,228,27+i*21,C):arrow(111,y,132,27+i*21,C))}).join("")).join("")+rect(136,14,88,68,C,"#16354a",7)+iconAt(person,180,35,C,.65)+t(180,59,"База",C,12,"middle",700)+t(180,73,"клиентов",C,12,"middle",700)},
 // 18. Request -> measured response time -> timely response.
 ()=>flow([["Запрос",chat,C],["Ожидание",clock,C],["Ответ",check,G]]),
 // 19. Explicitly record the customer's reason for refusing.
 ()=>gridCard(8,20,92,56,R)+iconAt(person,54,48,C,.82)+cross(85,29,R)+p("M102 48H142M142 18V78",L,1.4)+[["Цена",18],["Срок",48],["Условия",78]].map(([s,y])=>arrow(144,y,181,y,B)+chip(185,y,164,s,C)).join(""),
 // 20. Funnel: input inquiries, resulting share, orders.
 ()=>gridCard(8,10,98,56)+[30,57,84].map(x=>iconAt(person,x,38,B,.56)).join("")+cap(57,"Обращения",M)+arrow(109,38,133,38)+gridCard(137,10,86,56,C)+t(180,46,"%",C,27,"middle",750)+cap(180,"Конверсия",C)+arrow(226,38,251,38,G)+block(255,97,cart,"Заказы",G),
 // 21. Contact + purchase history collected in the same record.
 ()=>gridCard(8,10,344,76,C)+iconAt(person,39,39,C,.85)+t(39,70,"Клиент",M,12,"middle",650)+line(69,19,69,76,L)+rect(83,18,105,24,L,"#172c44",4)+t(135,34,"Контакты",C,12)+rect(83,48,105,24,L,"#172c44",4)+t(135,64,"Покупки",C,12)+arrow(191,44,217,44,C)+docRows(222,28,C)+smallCheck(328,44,G),
 // 22. Past purchase followed by a planned contact.
 ()=>flow([["Покупатель",person,B],["Напоминание",calendar,C],["Связь",mail,G]]),
 // 23. Repeat purchases, interval and reasons both measured.
 ()=>gridCard(8,10,114,56)+iconAt(cart,36,37,B,.66)+iconAt(cart,94,37,G,.66)+p("M40 20H90M85 16l5 4-5 4",C,1.4,"pi-flow")+cap(65,"Повтор",G)+arrow(125,38,151,38)+gridCard(155,10,197,56,C)+chip(164,27,178,"Как часто?",C)+chip(164,50,178,"Почему возвращаются?",G),
 // 24. Ask a client how satisfied they are, then record feedback.
 ()=>block(8,90,person,"Клиент",B)+arrow(101,38,123,38)+gridCard(127,10,106,56)+[147,180,213].map((x,i)=>iconAt(star,x,38,Y,.73)).join("")+cap(180,"Доволен?",Y)+arrow(236,38,258,38)+block(262,90,chat,"Отзыв",G),
 // 25. Seven days: equal-sized work and leisure pictograms.
 ()=>{const brief=(x,y,c)=>group(x,y,p("M-6 -10v-4h12v4",c,1.35)+rect(-15,-10,30,22,c,"#172a40",3)+line(-15,-2,15,-2,c)+rect(-3,-4,6,5,c,"#172a40",1)),
 sign=(x,y,c)=>group(x,y,p("M-4 9L10 -13L14 -10L0 12L-5 13Z",c,1.35,"","#172a40")+p("M8 -10l4 3M-4 9l4 3",c,1.2)+p("M-15 0h5l5-4 4-2Q1-7 2-5Q3-3 0-1l-2 2 4 1 4-4q2-2 3 0t-1 4L3 7q-2 3-6 3h-5l-7-3Z",c,1.3,"","#172a40")+p("M-9 0l2 5M-2 1l4 1",c,1.1)),
 money=(x,y,c)=>group(x,y,'<ellipse cx="0" cy="-1" rx="14.8" ry="12.8" fill="none" stroke="'+c+'" stroke-width="1.35"/>'+t(0,4,"₽",c,15,"middle",650)),
 cocktail=(x,y,c)=>group(x,y,p("M-15 -11H15L0 2Z M0 2V12M-8 12H8M-10 -7H10",c,1.35)+p("M6 -11l7-3",c,1.3)+circ(9,-9,2.4,c,"#302336")),
 family=(x,y,c)=>group(x,y,circ(-8,-11,2.8,c,c)+p("M-10 -7h4l2 8-1 2h-7l-1-2Z",c,.6,"",c)+p("M-11 -5L-15 1M-6 -5L1 0M-10 3L-12 12M-6 3L-4 12",c,1.9)+circ(8,-4,2.2,c,c)+p("M6 -1h4l2 6H5Z",c,.5,"",c)+p("M6 0L1 0M10 0l5 4M7 5l-1 7M10 5l2 7",c,1.6));
 const icons=[brief,brief,sign,money,brief,cocktail,family];return icons.map((f,i)=>{const x=8+i*49,weekend=i>=5,col=weekend?"#ff7b99":C;return rect(x,9,46,78,weekend?"#734151":L,weekend?"#302336":"#14253c",5)+t(x+23,26,["Пн","Вт","Ср","Чт","Пт","Сб","Вс"][i],col,13,"middle",650)+iconAt(f,x+23,56,col,.9)}).join("")},
 // 26. Clear split between personal tasks and tasks one can delegate.
 ()=>gridCard(8,20,100,56)+iconAt(person,58,48,C,.90)+p("M111 48H140M140 18V78",L,1.5)+[["Делаю сам",18],["Автоматизирую с ИИ",48],["Поручаю сотрудникам",78]].map(([s,y])=>arrow(142,y,164,y,C)+chip(168,y,184,s,C)).join(""),
 // 27. Four actionable steps from incoming request to delivery.
 ()=>flow([["Заявка",chat,C],["Задача",doc,C],["Работа",gear,C,.74],["Сделано",check,G]]),
 // 28. Several repetitive tasks reduced to one automated action.
 ()=>gridCard(8,10,94,56)+[28,55,82].map(x=>iconAt(doc,x,38,B,.64)).join("")+cap(55,"Рутина",M)+arrow(106,38,131,38)+block(135,90,gear,"Автоматизация",C,.88)+arrow(228,38,253,38,G)+block(257,95,check,"Результат",G),
 // 29. AI supports task solving and decision-making; no human replacement.
 ()=>flow([["Задача",chat,B],["ИИ",online,C],["Решение",doc,G]]),
 // 30. Financial model: income and expenses enter, then funds are allocated.
 ()=>{const rows=[["Развитие компании",17],["Рекламный бюджет",48],["Личный доход",79]];return chip(6,25,79,"Доходы",G)+chip(6,71,79,"Расходы",R)+arrow(88,25,105,34,G)+arrow(88,71,105,62,R)+gridCard(109,10,100,76,C)+circ(159,29,13,C,"#172c44")+p("M159 16V29L171 36M159 29L148 37",C,1.3)+p("M159 16A13 13 0 0 1 171 36L159 29Z",G,1.2,"","#345f32")+t(159,59,"Финансовая",C,12,"middle",650)+t(159,73,"модель",C,12,"middle",650)+rows.map(([label,y],i)=>arrow(213,22+i*26,235,y,C)+rect(237,y-10,117,20,L,"#172a40",5)+t(295.5,y+4,label,C,10.7,"middle",600)).join("")},
 // 31. Bottom-line profit is all revenue minus all expenses.
 ()=>block(8,96,coin,"Доходы",G)+minus(118,38,C)+block(132,94,coin,"Все расходы",R)+equals(240,38,C)+block(254,98,coin,"Прибыль",G),
 // 32. Forecast cash falls below the threshold; early action can avoid it.
 ()=>gridCard(8,10,344,58)+line(21,40,340,40,Y,"pi-flow")+p("M142 40L167 54L211 57L244 40Z","none",0,"","#583444")+p("M23 27L78 22L126 31L167 54L211 57L267 30L337 19",C,2,"pi-mark")+p("M126 31L167 30L211 27L267 30",G,1.5,"pi-flow")+t(203,21,"План",G,11,"middle",650)+circ(211,57,3.8,R,R,"pi-beat")+p("M211 57V67",R,1.4)+t(211,84,"Риск кассового разрыва",R,12,"middle",650),
 // 33. Reserve pays obligations when revenue falls.
 ()=>gridCard(8,10,98,56)+p("M23 24L45 31L58 29L89 53",R,2,"pi-mark")+p("M80 53h9v-9",R,1.5)+cap(57,"Доходы ↓",R)+arrow(109,38,131,38)+block(135,90,bank,"Резерв",G)+arrow(228,38,253,38,G)+block(257,95,shield,"Платежи",G)
];
function render(i){
 i=Number(i);if(!Number.isInteger(i)||i<0||i>=scenes.length)return "";
 const id="pulseGrid"+i;
 return '<div class="pulse-question-illustration" style="width:100%;margin:16px 0 2px;overflow:hidden;border:1px solid #293d57;border-radius:12px;background:#0e1b2c">'
 +'<svg viewBox="0 0 360 96" role="img" aria-label="'+esc(titles[i])+'" style="display:block;width:100%;height:auto;max-height:144px;font-family:inherit" xmlns="http://www.w3.org/2000/svg"><title>'+esc(titles[i])+'</title><defs><pattern id="'+id+'" width="18" height="16" patternUnits="userSpaceOnUse"><path d="M18 0H0V16" stroke="#1b3148" fill="none" stroke-width=".55"/></pattern></defs>'
 +'<style>.pulse-question-illustration .pi-flow{stroke-dasharray:3 5;animation:piFlow 1.45s linear infinite}.pulse-question-illustration .pi-beat{animation:piBeat 1.8s ease-in-out infinite}.pulse-question-illustration .pi-mark{animation:piMark 2.45s ease-in-out infinite}@keyframes piFlow{to{stroke-dashoffset:-16}}@keyframes piBeat{0%,100%{opacity:.55}50%{opacity:1}}@keyframes piMark{0%,100%{opacity:.68}50%{opacity:1}}@media(prefers-reduced-motion:reduce){.pulse-question-illustration .pi-flow,.pulse-question-illustration .pi-beat,.pulse-question-illustration .pi-mark{animation:none}}</style>'
 +'<rect width="360" height="96" fill="url(#'+id+')"/>'+scenes[i]()+'</svg></div>';
}
window.PulseIllustration={render};
})();