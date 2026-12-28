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
 "Запланированная рабочая неделя","Что делать самому и что делегировать","Понятный порядок исполнения заказа","Автоматизация повторяющейся работы","ИИ помогает с задачами и решениями","Учёт доходов и расходов","Прибыль после вычета всех расходов","Прогноз и предотвращение кассового разрыва","Резерв при снижении доходов"
];
const scenes=[
 // 1. Three questions to be answered by an understandable offer.
 ()=>flow([["Что купить",tag,B],["Как купить",cart,C],["Зачем",target,G]]),
 // 2. Compare relevant value dimensions (schematic, not a result).
 ()=>[["Цена",coin,Y],["Качество",star,C],["Удобство",check,G]].map(([s,f,c],i)=>{const x=9+122.5*i;return gridCard(x,10,98,56,c)+iconAt(f,x+49,23,c,.52)+rect(x+15,40,67,6,L,"#203b57",2)+rect(x+15,40,[45,28,40][i],6,B,"#2b567d",2)+rect(x+15,51,67,6,L,"#203b57",2)+rect(x+15,51,[30,49,58][i],6,c,"#365c59",2,"pi-mark")+cap(x+49,s,c)}).join("")+p("M119 38h10M242 38h10",M,1.4,"pi-mark"),
 // 3. Demand varies by position; the longest bar indicates which is in demand.
 ()=>gridCard(8,10,108,56)+iconAt(tag,62,38,C)+cap(62,"Ассортимент",M,12)+arrow(120,38,146,38)+
    [21,40,59].map((y,i)=>t(157,y+4,["А","Б","В"][i],M,12,"middle",650)+rect(169,y-6,176,12,L,"#192d45",3)+rect(169,y-6,[78,136,104][i],12,i===1?G:B,i===1?"#345f32":"#254d70",3,i===1?"pi-mark":"")).join("")+cap(255,"Сравнение спроса",C),
 // 4. Per-position margin: direct costs and retained part, not total business profit.
 ()=>["Товар А","Товар Б","Услуга В"].map((item,i)=>{const y=18+i*24,w=204,retained=[56,117,86][i];return t(10,y+4,item,M,12,"start",600)+rect(113,y-7,w,14,L,"#432d39",3)+rect(113+w-retained,y-7,retained,14,G,"#345f32",3,i===1?"pi-mark":"")}).join("")+
   rect(10,79,10,8,R,"#432d39",2)+t(26,87,"Прямые затраты",M,11.5,"start")+rect(207,79,10,8,G,"#345f32",2)+t(223,87,"Маржа",G,11.5,"start"),
 // 5. Client finds the actual offer online.
 ()=>flow([["Клиент",person,B],["Сайт",(x,y,c)=>browser(x,y,54,34,c),C],["Товары",tag,G]]),
 // 6. Three distinct steps without obstacles.
 ()=>flow([["Связаться",chat,B],["Узнать цену",coin,Y],["Заказать",cart,G]]),
 // 7. Check the four categories independently, including work terms.
 ()=>[["Цены",coin],["Товары",tag],["Контакты",phone],["Условия",doc]].map(([s,f],i)=>{const x=8+i*89;return gridCard(x,10,76,56)+iconAt(f,x+38,34,C,.7)+smallCheck(x+63,19)+cap(x+38,s,M,12)}).join(""),
 // 8. Alternative kinds of evidence that a visitor can see.
 ()=>[["Отзывы",chat],["Примеры",doc],["Результаты",(x,y,c)=>group(x,y,bars(-22,13,[13,23,31],11,6,c))]].map(([s,f],i)=>{const x=9+122.5*i;return block(x,98,f,s,i===2?G:C,.82)+smallCheck(x+84,19,G)}).join(""),
 // 9. New clients over successive days, no converging lines through people.
 ()=>p("M38 61H322",L,1.4)+[38,109,180,251,322].map((x,i)=>iconAt(person,x,33,i===4?G:C,.7)+circ(x,61,3,i===4?G:C,i===4?G:C,"pi-beat")+t(x,81,["Пн","Вт","Ср","Чт","Пт"][i],M,12,"middle",600)).join("")+p("M38 61H322",C,1.3,"pi-flow"),
 // 10. Regular promotion activity rather than a single graph.
 ()=>flow([["Действия",ad,B,.75],["Каждый день",calendar,C],["Клиенты",person,G]]),
 // 11. Independent sources flow to a shared result.
 ()=>branchIn([["Поиск",B],["Соцсети",C],["Реклама",Y]],"Клиенты",person),
 // 12. Plan steps ahead on a calendar, not just results.
 ()=>[["Цель",target],["Канал",ad],["Срок",calendar],["План",doc]].map(([s,f],i)=>{const x=8+i*89;return block(x,76,f,s,i===3?G:C,.74)+(i<3?gutter(x+76,x+89):"")}).join(""),
 // 13. Specific source gets recorded in the request.
 ()=>branchIn([["Поиск",B],["Реклама",Y],["Рекомендации",C]],"Источник заявки",tag),
 // 14. Correct formula: investments divided by new customers.
 ()=>block(8,96,coin,"Вложения",Y)+divide(118,38,C)+gridCard(132,10,94,56)+[154,179,204].map(x=>iconAt(person,x,38,B,.57)).join("")+cap(179,"Новые клиенты",M,12)+equals(240,38,C)+block(254,98,coin,"За клиента",G),
 // 15. Compare net return: one outcome positive, one negative.
 ()=>gridCard(8,10,88,56)+iconAt(coin,52,38,Y)+cap(52,"Вложения",Y)+p("M99 38H121Q136 38 136 24H157M121 38Q136 38 136 61H157",L,1.5)+arrow(137,24,155,24,G)+arrow(137,61,155,61,R)+
    rect(160,10,190,29,G,"#18382f",5)+t(176,29,"Окупается",G,13,"start",650)+smallCheck(333,24,G)+rect(160,47,190,29,R,"#322534",5)+t(176,66,"Не окупается",R,13,"start",650)+cross(333,61,R),
 // 16. Explicit count of inquiries for each separate channel (no fictional values).
 ()=>t(221,18,"Обращения по каналу",C,12,"middle",650)+[["Поиск",64],["Реклама",130],["Соцсети",98]].map(([s,v],i)=>{const y=34+i*21;return t(10,y+4,s,M,12,"start",600)+rect(106,y-6,239,12,L,"#192d45",4)+rect(106,y-6,v*1.65,12,i===1?C:B,i===1?"#407fab":"#254d70",4,i===1?"pi-mark":"")}).join(""),
 // 17. Separate kinds of incoming request are recorded in CRM.
 ()=>branchIn([["Звонки",B],["Сообщения",C],["Заявки",Y]],"Единая CRM",(x,y,c)=>group(x,y,rect(-26,-15,52,30,c,"#17354a",5)+t(0,5,"CRM",c,15,"middle",750))),
 // 18. Request -> measured response time -> timely response.
 ()=>flow([["Запрос",chat,B],["Время ответа",clock,Y],["Ответ вовремя",check,G]]),
 // 19. Explicitly record the customer's reason for refusing.
 ()=>gridCard(8,10,92,56,R)+iconAt(person,54,34,B,.74)+cross(85,19,R)+cap(54,"Отказ",R)+p("M102 38H142M142 19V77",L,1.4)+[["Цена",18],["Срок",48],["Условия",78]].map(([s,y])=>arrow(144,y,181,y,B)+chip(185,y,164,s,C)).join(""),
 // 20. Funnel: input inquiries, resulting share, orders.
 ()=>gridCard(8,10,98,56)+[30,57,84].map(x=>iconAt(person,x,38,B,.56)).join("")+cap(57,"Обращения",M)+arrow(109,38,133,38)+gridCard(137,10,86,56,C)+t(180,46,"%",C,27,"middle",750)+cap(180,"Конверсия",C)+arrow(226,38,251,38,G)+block(255,97,cart,"Заказы",G),
 // 21. Contact + purchase history collected in the same record.
 ()=>gridCard(8,10,344,76,C)+iconAt(person,39,39,C,.85)+t(39,70,"Клиент",M,12,"middle",650)+line(69,19,69,76,L)+rect(83,18,105,24,L,"#172c44",4)+t(135,34,"Контакты",C,12)+rect(83,48,105,24,L,"#172c44",4)+t(135,64,"Покупки",G,12)+arrow(191,44,217,44,C)+docRows(222,28,C)+smallCheck(328,44,G),
 // 22. Past purchase followed by a planned contact.
 ()=>flow([["Покупатель",person,B],["Напоминание",calendar,C],["Связь",mail,G]]),
 // 23. Repeat purchases, interval and reasons both measured.
 ()=>gridCard(8,10,114,56)+iconAt(cart,36,37,B,.66)+iconAt(cart,94,37,G,.66)+p("M40 20H90M85 16l5 4-5 4",C,1.4,"pi-flow")+cap(65,"Повтор",G)+arrow(125,38,151,38)+gridCard(155,10,197,56,C)+chip(164,27,178,"Как часто?",C)+chip(164,50,178,"Почему возвращаются?",G),
 // 24. Ask a client how satisfied they are, then record feedback.
 ()=>block(8,90,person,"Клиент",B)+arrow(101,38,123,38)+gridCard(127,10,106,56)+[147,180,213].map((x,i)=>iconAt(star,x,38,Y,.73)).join("")+cap(180,"Доволен?",Y)+arrow(236,38,258,38)+block(262,90,chat,"Отзыв",G),
 // 25. Five weekday columns with tasks planned in advance.
 ()=>[9,78,147,216,285].map((x,i)=>rect(x,10,65,56,L,"#14253c",5)+t(x+32,27,["Пн","Вт","Ср","Чт","Пт"][i],C,12,"middle",650)+rect(x+8,33,49,8,i===2?G:B,i===2?"#275833":"#26496c",2,i===2?"pi-mark":"")+rect(x+8,45,38-(i%3)*7,8,L,"#233952",2)).join("")+cap(180,"Неделя запланирована",C),
 // 26. Clear split between personal tasks and tasks one can delegate.
 ()=>gridCard(8,10,100,56)+iconAt(person,58,38,C,.8)+cap(58,"Руководитель",M,12)+p("M111 38H140M140 25V67",L,1.5)+arrow(142,25,178,25,B)+arrow(142,67,178,67,G)+chip(183,25,169,"Делаю сам",C)+chip(183,67,169,"Могу поручить",G),
 // 27. Four actionable steps from incoming request to delivery.
 ()=>flow([["Запрос",chat,B],["Заказ",doc,C],["Работа",gear,C,.74],["Готово",check,G]]),
 // 28. Several repetitive tasks reduced to one automated action.
 ()=>gridCard(8,10,94,56)+[28,55,82].map(x=>iconAt(doc,x,38,B,.64)).join("")+cap(55,"Рутина",M)+arrow(106,38,131,38)+block(135,90,gear,"Автоматизация",C,.88)+arrow(228,38,253,38,G)+block(257,95,check,"Готово",G),
 // 29. AI supports task solving and decision-making; no human replacement.
 ()=>flow([["Задача",chat,B],["ИИ",online,C],["Решение",doc,G]]),
 // 30. True accounting: income and expense entries captured in a ledger.
 ()=>chip(8,25,112,"Доходы",G)+chip(8,67,112,"Расходы",R)+p("M123 25H155Q169 25 169 44M123 67H155Q169 67 169 44",L,1.5)+arrow(172,44,208,44,C)+gridCard(212,10,140,56,C)+docRows(242,20,C)+cap(282,"Записи в учёте",C),
 // 31. Bottom-line profit is all revenue minus all expenses.
 ()=>block(8,96,coin,"Доходы",G)+minus(118,38,C)+block(132,94,coin,"Все расходы",R)+equals(240,38,C)+block(254,98,coin,"Прибыль",G),
 // 32. Forecast cash falls below the threshold; early action can avoid it.
 ()=>gridCard(8,10,344,58)+line(21,40,340,40,Y,"pi-flow")+p("M142 40L167 54L211 57L244 40Z","none",0,"","#583444")+p("M23 27L78 22L126 31L167 54L211 57L267 30L337 19",C,2,"pi-mark")+p("M126 31L167 30L211 27L267 30",G,1.5,"pi-flow")+t(203,21,"План",G,11,"middle",650)+circ(211,57,3.8,R,R,"pi-beat")+p("M211 57V67",R,1.4)+t(211,84,"Риск кассового разрыва",R,12,"middle",650)+t(329,36,"0 ₽",Y,11,"end"),
 // 33. Reserve pays obligations when revenue falls.
 ()=>gridCard(8,10,98,56)+p("M23 24L45 31L58 29L89 53",R,2,"pi-mark")+p("M80 53h9v-9",R,1.5)+cap(57,"Доходы ↓",R)+arrow(109,38,131,38)+block(135,90,bank,"Резерв",G)+arrow(228,38,253,38,G)+block(257,95,shield,"Платежи",G)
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