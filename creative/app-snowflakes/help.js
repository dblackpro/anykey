/* Illustrated, local help. All button artwork is taken from the live editor. */
(function(){
'use strict';
window.SnowHelp={render(host,{icons,svg,G,familyIcons,familyNames,framesIcons,lineIcon,widthPresets,erasePresets,plasticPresets,outlinePresets}){
 const pic=(path,cls='')=>'<span class="help-icon '+cls+'">'+svg(path)+'</span>';
 const icon=(name,cls='')=>pic(icons[name],cls);
 const textIcon=(text,cls='')=>'<span class="help-icon help-text-icon '+cls+'">'+text+'</span>';
 const row=(visual,title,desc)=>'<li class="help-row"><div class="help-visual">'+visual+'</div><div><strong>'+title+'</strong><p>'+desc+'</p></div></li>';
 const list=(...rows)=>'<ul class="help-rows">'+rows.join('')+'</ul>';
 const grid=(items)=>'<div class="help-grid">'+items.map(([visual,name])=>'<div class="help-sample">'+visual+'<small>'+name+'</small></div>').join('')+'</div>';
 const section=(title,body,open=false,id='')=>'<details class="help-section" id="'+id+'"'+(open?' open':'')+'><summary>'+title+'</summary><div class="help-section-body">'+body+'</div></details>';
 const familyGrid=()=>grid(G.families.map(key=>[pic(familyIcons[key]),familyNames[key]]));
 const shape=(key,size=8.6)=>pic('<path d="M'+G.sampleShape(key).map(v=>(12+v.X/G.S*size).toFixed(2)+','+(12-v.Y/G.S*size).toFixed(2)).join('L')+'Z" fill="currentColor" stroke="none"/>');
 const separators=grid(G.separators.map(k=>[k==='none'?icon('x'):k==='plain'?pic('<circle cx="12" cy="12" r="3" fill="currentColor"/>'):shape(k,9),k==='none'?'Без украшения':k==='plain'?'Точка':G.names[k]]));
 const widthGrid=(presets,brush=false)=>grid(presets.map((v,i)=>[pic(brush?'<path d="M3 12Q12 '+(12-i*2-1)+' 21 12Q12 '+(13+i*2)+' 3 12Z" fill="currentColor" stroke="none"/>':lineIcon([1,2.2,4,6.2][i])),v+' мм']));
 const profileGrid=grid([1,2,3,4].map(i=>[pic('<path d="M2 12C'+[3,5,7,9][i-1]+' '+(13-i*2)+' 18 '+(13-i*2)+' 22 12C18 '+(11+i*2)+' '+[3,5,7,9][i-1]+' '+(11+i*2)+' 2 12Z" fill="currentColor"/>'),'Профиль '+i]));
 const fillGrid=grid(['Тонкий контур','Средний контур','Толстый контур','Сплошная заливка'].map((name,i)=>[pic('<circle cx="12" cy="12" r="8" stroke-width="'+[1,2.8,5,1][i]+'" '+(i===3?'fill="currentColor"':'')+'/>'),name]));
 const shapeGrid=G.presets.map(group=>grid(group.map(k=>[shape(k),G.names[k]]))).join('');
 const rhythmGrid=grid([[textIcon('АБВ'),'На концах подряд'],[textIcon('А-Б-В'),'На концах через украшение'],[textIcon('АБВ','help-overline'),'Внутри подряд'],[textIcon('А-Б-В','help-overline'),'Внутри через украшение']]);
 const plasticArea=grid(plasticPresets.map((v,i)=>[pic('<circle cx="12" cy="12" r="'+(3+i*2)+'" stroke-dasharray="2 2"/>'),v+' мм']));
 const plasticStrength=grid([25,45,65,90].map((v,i)=>[pic('<path d="M3 12c5-'+(i*2+2)+' 13 '+(i*2+2)+' 18 0" stroke-width="'+(i+1)+'"/>'),v+'%']));
 host.innerHTML=
 '<div class="help-intro"><h3>Сделай снежинку за 3 шага</h3><div class="help-journey">'+
 ['Нарисуй','Настрой','Скачай'].map((v,i)=>'<button type="button" data-help-jump="'+['help-drawing','help-adjust','help-download'][i]+'">'+icon(['pen','cube','save'][i])+'<strong>'+(i+1)+'. '+v+'</strong></button>').join('')+
 '</div><p>Хочешь попробовать прямо сейчас? Нажми случайный пример, выбери стиль, посмотри на ёлке и сохрани свою первую игрушку. Ниже — подсказки для каждой кнопки.</p></div>'+
 section('С чего начать и куда нажимать',list(
 row(icon('folder'),'Открыть','Выбери ранее сохранённый файл Snowflake-… .json. Приложение восстановит рисунок и настройки.'),
 row(icon('moon')+icon('sun'),'Светлая / тёмная тема','Переключай внешний вид приложения. Цвет самой игрушки не изменится.'),
 row(icon('help')+icon('x'),'Помощь / закрыть','Открой эту инструкцию. Крестик сверху возвращает тебя к рисунку, ничего не стирается.'))+
 list(row(textIcon('Ø 70'),'Диаметр','Выбери размер от 50 до 240 мм, шаг — 5 мм. Все линии и буквы меняют размер пропорционально.'),
 row(textIcon('❄ 6'),'Число лучей','Выбери 3–32 луча. Нарисуй одну часть, приложение повторит её по кругу. У именной снежинки число выбирается автоматически.'),
 row(icon('mirror'),'Отражение','Включи зеркальность внутри одного луча. Рисунок с левой и правой стороны станет симметричным.'),
 row(icon('sector')+icon('circle'),'Сектор / круг','Сектор увеличивает рабочую часть, чтобы удобнее рисовать пальцем. Круг показывает всю снежинку.'),
 row(icon('undo')+icon('redo'),'Отмена / повтор','Отмени последнее действие или верни его обратно.'),
 row(icon('random'),'Случайный пример','Нажми и выбери один из шести стилей. Нажатие того же стиля создаёт другой рисунок; крестик закрывает выбор. Перед заменой рисунка приложение спросит разрешение.'))+
 familyGrid()+list(row(icon('trash'),'Очистить','Начни новую снежинку. Весь рисунок удаляется только после подтверждения.'),
 row('<span class="help-slider"><b>2.8 мм</b><i></i></span>','Бегунок слева','Вверх — толще, вниз — тоньше. Для фигур меняет толщину контура/заливку, для пластики — размер участка, для ластика — ширину стирания.')),true,'help-start')+
 section('1. Нарисуй — все 8 инструментов',
 '<p class="help-callout">Выбери инструмент под холстом. Под ним появятся его собственные настройки.</p>'+
 list(row(icon('pen'),'1. Карандаш','Води пальцем или мышью по холсту, будто карандашом. Линия получается сглаженной, обычной толщины.'))+widthGrid(widthPresets)+
 list(row(icon('brush'),'2. Кисть','Рисуй свободный мазок с заострёнными концами. Выбери толщину и профиль — форму перехода от тонкого к толстому.'))+widthGrid(widthPresets,true)+profileGrid+
 list(row(icon('line'),'3. Линия','Точки ставь коротким касанием. Выбери прямую или плавную кривую, затем способ построения.'))+
 grid([[icon('segment'),'Прямая'],[icon('curve'),'Кривая'],[icon('points'),'Две точки'],[icon('triple'),'Три точки'],[icon('poly'),'Ломаная'],[icon('spline'),'Плавная непрерывная']])+
 '<p>Для прямой коснись начала и конца. Для кривой — начала, изгиба и конца. В непрерывном режиме ставь новые точки; удерживай палец или кнопку мыши, чтобы закончить.</p>'+widthGrid(widthPresets)+
 list(row(icon('fill'),'4. Заливка','Коснись замкнутой области — внутри появится сплошное заполнение. Если ничего не происходит, сначала соедини края.'),
 row(icon('figures'),'5. Фигуры','Выбери готовый элемент. Перетащи его, потяни угловую ручку, чтобы изменить размер, верхнюю круглую ручку — чтобы повернуть. На сенсорном экране можно сводить, разводить и поворачивать двумя пальцами.'))+
 fillGrid+shapeGrid+list(row(icon('check','help-apply')+icon('x','help-cancel'),'Применить / отменить фигуру','Зелёная галочка добавит фигуру к рисунку. Красный крестик уберёт только выбранную, ещё не принятую фигуру.'),
 row(icon('text'),'6. Текст','Напиши имя или короткую фразу русскими либо латинскими буквами. Нажми «Готово» на клавиатуре. Снежинка изменится сразу; число лучей подберётся автоматически.'))+
 '<p><strong>Стиль</strong> — выбери один из шести.</p>'+familyGrid()+
 '<p><strong>Ритм</strong> — где будут буквы и как они чередуются с украшениями.</p>'+rhythmGrid+
 '<p><strong>Рамка</strong> — буква отдельно или внутри круглого медальона.</p>'+grid([[pic(framesIcons[0]),'Без рамки'],[pic(framesIcons[1]),'Круг']])+
 '<p><strong>Разделитель</strong> — какой значок будет между буквами. Например, имя АНЯ через один сектор даёт шесть лучей.</p>'+separators+
 '<p>В режиме текста рисовать пальцем нельзя; вернись к карандашу, чтобы дорисовать. Отмена действия возвращает прежний рисунок.</p>'+
 list(row(icon('plastic'),'7. Пластика','Потяни участок рисунка пальцем — он изменит форму, как мягкий пластилин. Увеличь область действия и силу, если хочешь изменить большой участок.'))+
 plasticArea+plasticStrength+
 list(row(icon('erase'),'8. Ластик','Проведи по рисунку, чтобы стереть часть линии или фигуры, а не весь объект. Выбери толщину ластика.'))+widthGrid(erasePresets)+
 '<div class="help-status-demo good">✓ Всё в порядке</div><p>Снежинка состоит из одной связной детали. Острые кончики допустимы. Можно скачать STL, но обязательно проверь модель перед настоящей печатью.</p>'+
 '<div class="help-status-demo bad">● Отдельные элементы</div><p>Есть детали, которые могут отвалиться. Коснись красного сообщения и подтверди добавление перемычек. После этого можешь изменить их форму пластикой. Если модель всё ещё красная, исправь её, прежде чем печатать.</p>',false,'help-drawing')+
 section('2. Настрой — как будет выглядеть игрушка',list(
 row(icon('top'),'Вид сверху','Плоский вид точно по контуру рисунка.'),
 row(icon('cube'),'Объёмный вид','Вращай снежинку пальцем или мышью, чтобы рассмотреть её толщину и края.'),
 row(icon('tree'),'На ёлке','Посмотри, как снежинка висит на золотой тесьме. Если ушка ещё нет, приложение предложит добавить его.'),
 row(icon('play')+icon('pause'),'Пуск / пауза','Включает и останавливает вращение в 3D или веточку. В праздничном режиме вместе с анимацией играет или затихает музыка.'),
 row('<span class="help-swatch" style="--sample:#6d87bc"></span>','Фон','Нажми кружок, выбери цвет под снежинкой. Цвет пластика не изменится.'),
 row('<span class="help-swatch" style="--sample:#fff"></span>','Материал','Выбери тип и цвет пластика Bambu Lab (PLA/PETG). Плашка показывает пример материала; реальный цвет на принтере может немного отличаться.'),
 row(icon('check','help-apply'),'Применить цвет','Галочка сохранит выбор. Если передумал — коснись за пределами палитры.'),
 row('<span class="help-slider horizontal"><b>2.6 мм</b><i></i></span>','Толщина снежинки','Ползунок от 0,6 до 6 мм меняет толщину игрушки, но не её размер сверху.'),
 row(icon('round'),'Скругление','Сделай края гладкими округлыми. Нажми ещё раз — отключишь.'),
 row(icon('chamfer'),'Фаска','Сделай небольшие косые срезы по краям. Фаска и скругление выбираются по очереди.'),
 row(icon('loop'),'Ушко','Добавляет отверстие 2,4 мм, чтобы продеть шнурок и повесить игрушку. Повторное нажатие убирает ушко.'))+
 '<p>Размеры под просмотром показывают ширину, высоту и толщину готовой игрушки в миллиметрах.</p>',false,'help-adjust')+
 section('3. Скачай — распечатай, поделись или сохрани',list(
 row(icon('cube')+textIcon('STL'),'STL — на 3D-принтер','Скачай объёмную модель. Открой её в программе для подготовки 3D-печати (например, Bambu Studio). Проверь размер и каждый слой вместе со взрослым, затем печатай.'),
 row(icon('pdf'),'PDF — на бумагу','Выбери «Одна снежинка» для одного рисунка или «Заполнить лист А4» для нескольких одинаковых. При большом размере приложение разделит рисунок на листы. Печатай с масштабом 100% («Фактический размер»), чтобы размер не изменился.'),
 row(icon('image')+textIcon('PNG'),'PNG — красивая картинка','Откроется праздничный вид. Нажми «Скачать картинку» для сохранения или «Поделиться» для отправки друзьям. Если устройство не умеет делиться файлом, картинка скачается.'),
 row(icon('save')+textIcon('JSON'),'JSON — сохранить работу','Сохрани проект как файл Snowflake-… .json, чтобы позднее продолжить рисовать. Открой его кнопкой папки в шапке.'))+
 '<p class="help-callout">Перед печатью покажи модель взрослому. Зелёная проверка полезна, но не заменяет проверку слайсером и пробную печать.</p>',false,'help-download');
 if(host.querySelectorAll)for(const button of host.querySelectorAll('[data-help-jump]'))button.onclick=()=>{const part=host.querySelector('#'+button.dataset.helpJump);if(part){part.open=true;part.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}};
 }};
})();
