// Original editorial artwork. Each illustration is rendered once as an SVG background.
// No third-party posters, fonts, tracking pixels or image requests.
(() => {
  let seed=255;
  const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
  const repeat=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const path=(d,fill,props='')=>'<path d="'+d+'" fill="'+fill+'" '+props+'/>';
  const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
  const disc=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const line=(d,c,w=1)=>path(d,'none','stroke="'+c+'" stroke-width="'+w+'"');
  const grad=(id,colors,x=0,y=1)=>'<linearGradient id="'+id+'" x2="'+x+'" y2="'+y+'">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
  const birds=(x,y)=>'<g transform="translate('+x+' '+y+') rotate(-11)">'+
    repeat(9,i=>{const a=rand(190),b=rand(54),k=2+rand(8);return line('M'+a+' '+b+'q'+k+' -1 '+(k+2)+' 4q2 -5 '+k+' -7','#36273b',1.4)})+'</g>';
  function install(id,sky,defs,art){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 800 450"><defs>'+
      grad('sky',sky)+defs+'<filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".78" numOctaves="3" stitchTiles="stitch"/></filter></defs>'+
      rect(0,0,800,450,'url(#sky)')+art+'<rect width="800" height="450" filter="url(#paper)" opacity=".15" style="mix-blend-mode:overlay"/></svg>';
    document.documentElement.style.setProperty('--art'+id,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  }
  function skyline(){
    let s=disc(558,210,91,'#ffd191')+disc(558,210,83,'#ffe1aa');
    s+=repeat(48,()=>rect(rand(800),rand(155)+58,rand(230)+25,rand(4)+1,'#ffc39b38'));
    s+=repeat(3,i=>repeat(32,j=>{
      const x=27*j+rand(12)-25, w=14+rand(52),h=24+rand(90)+i*15,y=310-h+i*29;
      const col=['#c37469','#754668','#312952'][i];
      return rect(x,y,w,h+45,col)+rect(x+3,y-6,9,8,col)+rect(x,y,w*.2,h,'#fc97574f');
    }));
    function tower(x,y,w,roof){
      let t=rect(x,y,w,390-y,'url(#glass)')+rect(x+w*.7,y,w*.3,390-y,'#111e47');
      t+=rect(x+5,y-7,w-10,8,'#1b2a55')+rect(x+w*.42,y-roof,3,roof,'#1d2349')+disc(x+w*.42,y-roof,2,'#ff6a4b');
      t+=rect(x-2,y,w+3,3,'#ff9c71')+rect(x,y+2,2,385-y,'#ff8651');
      t+=repeat(Math.floor((377-y)/9),i=>{
        const k=y+6+i*9;
        return rect(x+3,k,w*.68,2,'#5271a3')+repeat(4,()=>rect(x+3+rand(w-8),k,2+rand(6),3,['#ffce88','#fa9b76','#b4d5ed','#1c2e52'][rand(4)]));
      });
      return t;
    }
    s+=tower(266,170,50,16)+tower(339,125,57,27)+tower(389,178,33,12)+tower(644,90,61,34)+tower(695,168,56,29)+tower(770,95,54,49);
    s+=path('M452 350 467 94 483 38 504 89 515 350Z','#1e2d56')+
      path('M467 94 483 38 484 350 452 350Z','#354779')+line('M454 306L468 94 483 38 504 89 512 300','#ffb07a',3)+
      repeat(44,i=>rect(469-i*.28,99+i*5,34+i*.49,2,i%6?'#5367a2':'#feb374'))+
      line('M483 42V0','#263055',2);
    s+=path('M0 215L120 267 300 311 422 349 548 379 800 407V450H0Z','#101935')+
      path('M0 244C293 279 404 431 800 321V450H0Z','#162143')+
      line('M0 244C256 305 400 418 800 309','#ff824c',7)+
      line('M0 252C256 313 400 426 800 317','#ffe1a5',3);
    s+=line('M0 36Q307 195 800 12M0 42Q331 190 800 45M0 67Q321 212 804 27','#122341',2);
    s+=path('M751 450 744 32H751L762 450ZM703 55V47L797 33V41Z','#10192e');
    s+=line('M0 365 800 319M0 370 800 324M0 412 800 366','#0d1428',5)+repeat(12,i=>rect(i*73,367-i*4.1,5,120,'#0e1427'));
    // A commuter on the bridge.
    s+='<g transform="translate(585 182) scale(1.04)">'+path('M-18 28Q-23 18-20 8L-17 5-18 2Q-11-9 4-7L17-3 15 1Q25 6 18 21L14 32 12 39 20 48 47 61 52 85 56 121 46 152 36 157 32 186 24 186 23 270 3 270 0 196-15 270-42 270-30 174-43 170-46 154-53 154-58 107-48 62-16 43-14 34Z','#11172b')+
        line('M-46 104-42 64-13 47-10 38M-25 56Q10 80 22 130M35 66 30 130','#455276',3)+
        line('M-18 18Q-23-3 2-8M-48 64-18 45M-57 105-48 63','#ffbe80',2)+'</g>';
    return s;
  }
  install(1,['#293f90','#8383bd','#f9a27a','#ffac56','#323469'],grad('glass',['#3a3765','#182549']),skyline());

  function coast(){
    let s=disc(547,185,154,'#ffce84')+disc(547,185,146,'#ffe3a7');
    s+=repeat(17,()=>rect(rand(670),rand(228),70+rand(220),rand(4)+1,'#ffdc9a40'))+birds(198,121);
    s+=path('M0 275 112 229 191 252 275 218 324 240 429 249 540 279 634 251 724 219 800 227V342H0Z','#af4b41')+
      path('M0 301 204 246 359 268 477 291 676 269 750 240 800 254V347H0Z','#863345');
    s+=rect(0,295,800,155,'url(#sea)')+repeat(140,()=>rect(rand(800),rand(155)+295,rand(110),1+rand(2),'#ffae7459'));
    s+=repeat(45,()=>rect(483+rand(100),296+rand(105),rand(54)+10,2+rand(3),'#fee7a2'));
    // Long hair and the line of a face against the sun.
    s+=path('M437 450Q435 378 479 327Q503 307 536 290L553 274Q555 256 545 228C487 227 488 179 506 155Q514 78 583 76C618 76 658 106 649 148L656 167 653 176 666 191Q669 197 655 197L653 207 648 210 651 215 646 220Q645 238 634 239L609 234 609 268Q653 303 671 338L719 450Z','#351a31')+
      path('M609 268Q569 271 553 255Q481 321 405 335Q525 287 513 217Q456 217 422 273Q357 365 187 314Q305 321 339 260C382 151 473 175 495 134Q520 67 583 76Q507 105 571 192Q601 247 609 268Z','#421b33')+
      path('M648 143Q635 88 575 86Q562 102 558 133Q607 114 620 152Q617 131 604 116Q643 125 655 188L646 171Q633 212 644 220L620 195Q632 220 618 234L603 245 592 203 550 146Z','#572138')+
      path('M590 114Q635 120 649 153L656 168 653 176 666 192 654 195 652 206 646 208 650 214 644 219Q643 238 631 235L609 229 602 244Q613 202 598 189Q626 177 590 114','#79313e')+
      path('M627 166Q639 170 650 164L655 161Q652 168 643 171L632 169Z','#32142a')+
      path('M652 207L637 207 649 210Z','#ff8b63')+
      line('M646 139 656 168 653 175 666 191 662 195M646 220Q645 242 629 238M612 273Q659 310 665 339','#ffc679',2)+
      path('M607 272 528 308 517 341 582 335 598 294 613 284 631 298 668 342 688 422 525 461 456 400 486 310 554 269Z','#702337')+
      path('M447 382Q544 345 612 280L549 293 511 261Q491 315 430 322Z','#ab3437')+
      path('M414 450 422 373 506 312 585 295 484 359 668 451Z','#4b1a32');
    s+=repeat(13,i=>line('M'+(567+rand(29))+' '+(78+rand(44))+'C'+(462+rand(70))+' '+(38+rand(80))+' '+(434+rand(75))+' '+(235+rand(60))+' '+(242+rand(72))+' '+(146+rand(158)),i%3?'#51192d':'#842939',1+rand(3)));
    return s+line('M549 105Q535 165 585 202T604 280M607 100Q673 128 642 202M602 105Q631 177 596 235','#bb4b3d',1.2)+
      line('M682 390 660 324 611 273 575 283','#ff935c',2);
  }
  install(2,['#bc373a','#ff744c','#ffac60','#fe924b','#8a2c37'],grad('sea',['#fe8457','#8b3243']),coast());
  function parking(){
    let s='<g transform="translate(500 222) rotate(31)">';
    s+=rect(-1070,-510,2200,1100,'#286369');
    s+=repeat(10,i=>{
      let x=i*194-880;
      return rect(x,-500,6,710,'#e0d59c')+rect(x,204,194,6,'#e0d59c')+
        rect(x+50,-148,100,12,'#192f39')+rect(x+50,-154,100,9,'#ffb83e')+
        rect(x+57,-154,9,9,'#254358')+rect(x+136,-154,9,9,'#254358');
    });
    s+=line('M-930 278H960','#ffd268',7)+line('M-930 289H960','#ffd268',3);
    s+=path('M-310 334h132v-23l65 41-65 41v-23h-132Z','#eee6b1');
    function car(x,y,c,w){
      return '<g transform="translate('+x+' '+y+')">'+
        path('M-72-139 -200 79 -201 335 -79 360 65 148Z','#102c3a99')+
        '<rect x="-72" y="-138" width="144" height="308" rx="30" fill="#132838"/>'+
        path('M-67 138-68-115Q-65-131-45-133H44Q64-131 68-112L66 140Q65 155 46 159H-46Q-64 155-67 138Z',c)+
        path('M-62-106 Q0-122 62-106L62-46-62-46Z',w)+
        path('M-62-45Q0-64 62-45L50 11Q0 3-50 11Z','#0d2c40')+
        path('M-62-41Q-8-53 48-44L8-4-51 8Z','#2c5060')+
        path('M-50 94Q0 101 50 94L59 131Q0 139-59 131Z','#123147')+
        line('M-52 108H53M-55 115H55M-55 122H55','#456270',2)+
        path('M-62-29 -54 12 -54 90 -61 116ZM62-29 54 12 54 90 61 116Z','#132f40')+
        rect(-49,15,98,74,w)+rect(57,-24,20,9,c)+rect(-77,-24,20,9,c)+
        rect(-59,-121,31,11,'#fff6cc')+rect(27,-121,31,11,'#fff6cc')+
        rect(-61,143,34,9,'#f14331')+rect(27,143,34,9,'#f14331')+
        rect(-12,146,24,8,'#fcdeb7')+line('M67 100V-99Q66-123 58-124M-47 16H48','#fffad8',3)+'</g>';
    }
    s+=car(-386,-10,'#174352','#38636d')+car(390,-14,'#aca688','#e0dbbe')+car(-3,-1,'#ed7615','#ffb629')+'</g>';
    return s+path('M0 0H390L66 450H0ZM491 0H544L196 450H129Z','#0c233d65')+
      path('M800 78V450H533Z','#0d344c57')+
      repeat(8,i=>line('M0 '+(i*17)+'L800 '+(280+i*13),'#f8efc309',3));
  }
  install(3,['#008888','#173c51'],'',parking());
  function country(west){
    const colors=west?['#cf905a','#a65c4c','#65354a','#391f39']:['#739a89','#3c786d','#225562','#152d43'];
    let s=disc(537,135,81,'#ffe7a0')+birds(301,94);
    for(let i=0;i<4;i++){
      let x=-20,y=170+i*64,d='M-20 '+y;
      while(x<830){
        x+=40;
        d+=' L'+x+' '+(y+rand(west?91:51)+Math.round(39*Math.sin(x/80+i*3)));
      }
      s+=path(d+'V460H-20Z',colors[i]);
      if(i===1){
        if(west){
          s+=path('M375 344 383 194H527L546 324Z','#6b393c')+
            rect(388,111,130,85,'#77413a')+
            rect(392,119,115,68,'#c47845')+
            repeat(5,j=>rect(399+j*22,137,14,39,'#4d3036'))+
            path('M338 172 Q405 164 435 123H475Q508 164 569 172L553 188H354ZM349 101Q405 108 439 71L453 52 463 71Q501 108 554 101L540 119H363Z','#522d37')+
            path('M447 72V2l4 3v66ZM453 7L552 29 451 51Z','#b2362a');
        }else{
          s+=repeat(5,j=>{
            const x=375+j*68,y=243+rand(20);
            return rect(x,y,67,76,'#fbd89b')+path('M'+(x-7)+' '+y+'l34 -34 54 34Z','#583f3d')+rect(x+19,y+10,16,26,'#82473f');
          });
          s+=line('M0 50Q288 189 614 68L800 118M0 65Q288 213 614 89L800 132','#253e47',3)+rect(610,42,8,290,'#203641')+rect(581,67,65,7,'#203641');
        }
      }
    }
    return s;
  }
  install(4,['#67bdbf','#ffe59a','#deb869'],'',country(false));
  install(5,['#b8513f','#f1aa52','#e4ae69'],'',country(true));
})();
