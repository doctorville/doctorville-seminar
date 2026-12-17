/* 닥터빌 세미나 신청 솔루션 — 신청 사이트(data-app="member") / 관리자 사이트(data-app="admin") 공용 스크립트 */
(function(){
'use strict';
const APP=document.body.dataset.app==='admin'?'admin':'member';
const CFG=window.DV_CONFIG||{};
/* 단가표는 코드에 두지 않고 Supabase price_tiers 테이블(로그인 사용자만 조회)에서 불러옵니다 */
const PRICE={L:[],D:[],R:[]};
const ST={req:{label:'신청',ch:'신'},rev:{label:'검토중',ch:'검'},ok:{label:'확정',ch:'확'},adj:{label:'조정',ch:'조'}};
const STATUS_ORDER=['req','rev','adj','ok'];
const TYPES=['라이브세미나','웹심포지움'];
/* 2026-12 디자인 개편: 시작 시간 기본값은 점심 13:00, 저녁 18:30 (유형 무관) */
const START_T={L:'13:00',D:'18:30'};
const tm=v=>{const x=/^(\d{1,2}):?(\d{2})$/.exec(String(v||'').trim());return x&&+x[1]<24&&+x[2]<60?String(+x[1]).padStart(2,'0')+':'+x[2]:'';};
const typeShort=t=>t==='웹심포지움'?'심포':'라이브';
const DOWK='일월화수목금토';
function dLabel(ds){const d=new Date(ds+'T00:00:00');return (d.getMonth()+1)+'월 '+d.getDate()+'일('+DOWK[d.getDay()]+')';}
const IC={
 cal:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
 list:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/></svg>',
 bell:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
 table:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/></svg>',
 truck:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h11v9H3zM14 10h4l3 3v2.5h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
 quiz:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17" rx="3"/><path d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4"/></svg>',
 users:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.2a5 5 0 0 1 3 4.8"/></svg>',
 out:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5h4.5v15H14M10 8l-4 4 4 4M6 12h10"/></svg>',
 l:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
 r:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
 x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 ex:'<svg class="ex" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M9 20.5h6M10.5 8.8v4.4l3.8-2.2z"/></svg>'};
(function(){try{if(!document.querySelector('link[data-pretendard]')){const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';l.dataset.pretendard='1';document.head.appendChild(l);}}catch(e){}})();
function slotFree(key){return !S.apps[key]&&!S.locks.has(key);}
function firstFree(ds,m,ext){return (ext?[4,5]:[1,2,3]).find(n=>slotFree(ds+'_'+m+'_'+n))||0;}
function leftDv(ds,m){return [1,2,3].filter(n=>slotFree(ds+'_'+m+'_'+n)).length;}
const normType=t=>t==='웹심포지움'?'웹심포지움':'라이브세미나';
/* 닥터빌 사이트 질환 카테고리(17) */
const DV_CATS=['감염성질환','알레르기질환','암질환','비만질환','내분비질환','정신질환','신경질환','디지털헬스기기','심혈관질환','호흡기질환','소화기질환','피부/성형질환','근골격질환','비뇨생식기질환','여성 및 소아질환','눈귀질환','기타질환'];
/* 심층 피드백 주관식 문항 수 · 문항은 빌웨이 설문 문항은행(매일 08:00 갱신)에서 선택 */
const SURVEY_Q={'인식형':0,'리뷰형':1,'분석형':2,'적용형':3};
const sqText=x=>typeof x==='string'?x:((x&&x.q)||'');
const QTYPE={SHORT_ANSWER:'단답형',LONG_TEXT:'서술형'};
function sqLabel(cid,gid){const g=(S.sbGroups||[]).find(x=>x.client_id===cid&&x.group_id===gid);const v=g?(g.item||g.name||'').trim():'';return v||(gid==null?'기타':'그룹 '+gid);}
function sqStateText(a){if(!a.surveyOn||!(SURVEY_Q[a.survey]||0))return'';if(a.sqConfirmed)return'확정'+(a.sqConfirmedBy?' ('+a.sqConfirmedBy+')':'');return (a.surveyQ||[]).length?'확정 대기':'문항 미선택';}
const canNonAcad=()=>isAdmin()||!!(S.me&&S.me.company==='엠서클');
const venueText=a=>(a.venue||'')+(a.rentalStart?'('+a.rentalStart+'~'+(a.rentalEnd||'')+')':'');
const pfById=id=>(S.platforms||[]).find(p=>p.id===id)||null;
const dvPlatform=()=>(S.platforms||[]).find(p=>p.is_doctorville)||{name:'닥터빌',short:'닥터빌',color:'#1D4ED8',logo_url:'',is_doctorville:true};
function pfFor(n,a){if(a&&a.platformId&&pfById(a.platformId))return pfById(a.platformId);if(Number(n)<=3)return dvPlatform();const id=(S.slotPf||{})[n];return id?pfById(id):null;}
function pfIcon(p){if(!p)return'<span class="pfi pfi-ext" title="외부 플랫폼(미지정)">외부</span>';
  if(p.logo_url)return'<img class="pfi pfi-img" src="'+esc(p.logo_url)+'" alt="'+esc(p.name)+'" title="'+esc(p.name)+'">';
  return'<span class="pfi" style="background:'+esc(p.color||'#7C3AED')+'" title="'+esc(p.name)+'">'+esc(p.short||p.name)+'</span>';}
function surveyItem(f){return (f.leadItem||'').trim()||((f.items||[]).find(x=>x.trim())||'').trim();}
const MODES=['생방송','재송출','녹화','녹화송출'];
const SURVEYS=['인식형','리뷰형','분석형','적용형'];
const PROGRESS=['진행예정','진행완료','연기','취소'];
const SURVEY_ST=['준비중','진행중','마감','결과전달'];
const timeText=a=>a.startTime&&a.endTime?a.startTime+'~'+a.endTime:(a.startTime||a.adm.time||'');
const surveyStText=a=>a.surveyStatus||(a.surveyOn?'준비 전':'해당 없음');
const DOW=['월','화','수','목','금'];
const CAT_KINDS=['질환','진료과'];
const CAT_PRESET={
  '질환':['고혈압','이상지질혈증','당뇨병','비만','대사증후군','골다공증','갑상선질환','심부전','심방세동','관상동맥질환','말초동맥질환','뇌졸중','치매','파킨슨병','뇌전증','편두통','우울증','불안장애','불면증','조현병','ADHD','천식','만성폐쇄성폐질환(COPD)','알레르기비염','위식도역류질환','기능성소화불량','과민성장증후군','염증성장질환','지방간','만성간질환','B형간염','만성콩팥병','전립선비대증','과민성방광','발기부전','골관절염','류마티스관절염','통풍','근골격계 통증','신경병증성 통증','아토피피부염','건선','여드름','대상포진','인플루엔자','감염질환','백신·예방접종','빈혈','혈전증','폐암','유방암','위암','대장암','간암','갱년기','안구건조증','녹내장','황반변성'],
  '진료과':['내과','순환기내과','내분비내과','소화기내과','호흡기내과','신장내과','감염내과','류마티스내과','혈액종양내과','가정의학과','신경과','정신건강의학과','정형외과','신경외과','일반외과','흉부외과','산부인과','소아청소년과','비뇨의학과','피부과','안과','이비인후과','재활의학과','마취통증의학과','영상의학과','진단검사의학과','응급의학과','성형외과','방사선종양학과','핵의학과','직업환경의학과','치과','한의과']
};
const MAX_ITEMS=10,MAX_SPK=5;
const isSympo=f=>f&&f.type==='웹심포지움';
const KIND={new:'신규 접수',changed:'신청 변경',status:'상태 변경',assign:'세미나 배정'};
/* 주요 제약사 목록(샘플) — 공식 등록 목록으로 교체하세요 */
const PHARMA=['GC녹십자','HK이노엔','JW중외제약','SK케미칼','경동제약','경보제약','고려제약','광동제약','구주제약','국제약품','대우제약','대웅바이오','대웅제약','대원제약','대한뉴팜','대한약품','대화제약','동구바이오제약','동국제약','동성제약','동아에스티','동화약품','마더스제약','명인제약','바이넥스','보령','부광약품','비씨월드제약','삼아제약','삼일제약','삼진제약','삼천당제약','서울제약','셀트리온제약','신일제약','신풍제약','아주약품','안국약품','알리코제약','알보젠코리아','영진약품','우리들제약','위더스제약','유나이티드제약','유니메드제약','유한양행','이연제약','일동제약','일양약품','제일약품','조아제약','종근당','종근당바이오','진양제약','코오롱제약','테라젠이텍스','하나제약','한국글로벌제약','한국맥널티','한국유나이티드제약','한국콜마','한국파마','한국프라임제약','한독','한림제약','한미약품','한올바이오파마','한풍제약','현대약품','환인제약','휴온스','휴텍스제약',
'길리어드사이언스코리아','바이엘코리아','사노피-아벤티스 코리아','암젠코리아','한국MSD','한국노바티스','한국노보노디스크제약','한국다케다제약','한국로슈','한국릴리','한국먼디파마','한국메나리니','한국베링거인겔하임','한국비아트리스','한국세르비에','한국아스텔라스제약','한국아스트라제네카','한국애브비','한국얀센','한국에자이','한국오츠카제약','한국유씨비제약','한국쿄와기린','한국페링제약','한국화이자제약','한국BMS제약','한국GSK','한국머크'];
const ADMMAP={time:'time_text',cid:'cid',surveyDist:'survey_dist',vendor:'vendor',channel:'channel',manager:'manager',pmInternal:'pm_internal',applicants:'applicants',attendees:'attendees',surveyParticipants:'survey_participants',privacy:'privacy',questions:'questions',replay:'replay',place:'place',surveyPaid:'survey_paid',basePrice:'base_price',surveyPay:'survey_pay',surveyBill:'survey_bill',finalPrice:'final_price'};
const ADMNUM=new Set(['applicants','attendees','surveyParticipants','basePrice','surveyPay','surveyBill','finalPrice']);
const ADMSEL={replay:[['','미정'],['제공','제공'],['미제공','미제공']],surveyPaid:[['','미정'],['Y','Y (지급)'],['N','N (미지급)']]};
function admField(pre,id,label,ph,val){
  if(ADMSEL[id]){const o=ADMSEL[id].slice();if(val&&!o.some(x=>x[0]===val))o.push([val,val]);
    return '<div class="fld"><label for="'+pre+id+'">'+label+'</label><select id="'+pre+id+'">'+o.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===val?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></div>';}
  return '<div class="fld"><label for="'+pre+id+'">'+label+'</label><input id="'+pre+id+'"'+(ADMNUM.has(id)?' type="number" inputmode="numeric" min="0"':'')+' placeholder="'+esc(ph||'')+'" value="'+esc(val)+'"></div>';
}
function vendorSelect(idAttr,cur){return '<select id="'+idAttr+'"><option value="">미배정</option>'+S.vendors.map(v=>'<option value="'+v.id+'"'+(v.id===cur?' selected':'')+'>'+esc(v.name)+'</option>').join('')+'</select>';}

let sb=null;
const S={filt:'all',step:1,maxStep:1,sbGroups:[],sbClients:[],sbItems:[],sqp:null,platforms:[],slotPf:{},bank:[],vendors:[],vpoll:null,mem:{list:[],q:'',role:'all',st:'all',loaded:false},memDrawer:null,me:null,user:null,view:'login',tab:'cal',y:0,m:0,apps:{},locks:new Set(),sel:null,mode:null,form:null,editing:false,confirmCancel:false,notis:[],chan:null,err:'',busy:false,
  customCos:[],su:{coMode:'search',coQ:'',coSel:''},al:{scope:'month',y:0,m:0,from:'',to:'',q:'',st:'all'},drawer:null,pref:null};

const $=(id)=>document.getElementById(id);
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=(n)=>String(n).padStart(2,'0');
const ymd=(d)=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=ymd(new Date());
const won=(v)=>Number(v).toLocaleString('ko-KR')+'원';
const fmtN=(v)=>(v===''||v==null||isNaN(Number(v)))?String(v==null?'':v):Number(v).toLocaleString('ko-KR');
const isAdmin=()=>!!(S.me&&S.me.role==='admin');
const isVendor=()=>!!(S.me&&S.me.role==='vendor');
const idEmail=(id)=>id+'@'+(CFG.LOGIN_EMAIL_DOMAIN||'seminar.example.com');
const nOrBlank=(v)=>(v===''||v==null)?'':(isNaN(Number(v))?v:Number(v));
(function(){const d=new Date();d.setMonth(d.getMonth()+1);S.y=S.al.y=d.getFullYear();S.m=S.al.m=d.getMonth();})();
let toastT=null;
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true;},3600);}
function typeTag(t){if(t==='웹심포지움')return'<span class="tag sympo">심포</span>';return'<span class="tag zoom">라이브</span>';}
function sortKey(k){const p=k.split('_');return p[0]+(p[1]==='L'?'0':'1')+p[2];}
function slotLabel(key){
  const [ds,meal,n]=key.split('_');const d=new Date(ds+'T00:00:00');
  return (d.getMonth()+1)+'월 '+d.getDate()+'일('+'일월화수목금토'[d.getDay()]+') '+(meal==='L'?'점심':'저녁')+' · '+n+'번 슬롯';
}
const spName=x=>x.spk+(x.aff?' ('+x.aff+')':'');
function speakersText(a,sep){
  const all=(a.speakers||[]).filter(x=>x.spk||x.aff);
  const chair=all.find(x=>x.role==='chair');const sp=all.filter(x=>x.role!=='chair');
  const out=[];if(chair)out.push('[좌장] '+spName(chair));
  sp.forEach(x=>out.push((x.chair?'[좌장 겸 연자] ':'')+spName(x)+(x.topic?' – '+x.topic:'')));
  return out.join(sep);
}
function catKind(n){for(const k of CAT_KINDS){if(CAT_PRESET[k].includes(n))return k;}const c=(S.customCats||[]).find(x=>x.name===n);return c?c.kind:'';}
function catLabel(n){return n||'';}
function calcPrice(f){
  if(f.acad==='비학술')return{ok:false,excluded:true,basis:'비학술',msg:'비학술 행사는 예상 금액 산정 대상이 아닙니다.'};
  const col=f.mode==='재송출'?'R':(f.type==='웹심포지움'?'D':'L');
  const colName=col==='R'?'재송출':(col==='D'?'웹심포':'라이브세미나');
  const list=PRICE[col];
  if(!list.length)return{ok:false,basis:colName+' 단가',msg:'단가 정보가 아직 등록되지 않았습니다. 운영팀에 문의하세요.'};
  const n=parseInt(f.recruit,10);
  const max=list[list.length-1].tier;
  if(!n||n<=0)return{ok:false,basis:colName+' 단가',msg:'모집 인원을 입력하면 자동 계산됩니다.'};
  if(n>max)return{ok:false,basis:colName+' · '+max.toLocaleString('ko-KR')+'명 초과',msg:max.toLocaleString('ko-KR')+'명 초과 규모는 별도 협의가 필요합니다.'};
  const t=list.find(x=>x.tier>=n);
  return{ok:true,v:t.price,basis:colName+' · '+t.tier.toLocaleString('ko-KR')+'명 구간'};
}
async function loadPrices(){
  const r=await sb.from('price_tiers').select('col,tier,price').order('tier');
  PRICE.L=[];PRICE.D=[];PRICE.R=[];
  if(!r.error)r.data.forEach(x=>{if(PRICE[x.col])PRICE[x.col].push({tier:x.tier,price:Number(x.price)});});
  if(S.mode==='form'&&$('price'))$('price').innerHTML=priceHtml();
}
function basePrice(a){if(a.adm.basePrice!=='')return Number(a.adm.basePrice);if(a.acad==='비학술')return'산정 제외';return a.priceList!=null?a.priceList:'';}
function finalPrice(a){if(a.adm.finalPrice!=='')return Number(a.adm.finalPrice);const b=basePrice(a);if(typeof b!=='number')return'';return b+(Number(a.adm.surveyBill)||0);}

/* ---------- data mapping ---------- */
function fromRow(r){
  let ad=r.application_admin;if(Array.isArray(ad))ad=ad[0];ad=ad||{};
  const adm={};Object.keys(ADMMAP).forEach(k=>{const v=ad[ADMMAP[k]];adm[k]=v==null?'':String(v);});
  return{id:r.id,key:r.slot_key,date:r.event_date,meal:r.meal,slot:r.slot,company:r.company,userId:r.user_id,applicant:r.applicant||'',status:r.status,acad:r.acad,type:r.type,mode:r.mode,cat:r.category||'',
    leadItem:r.lead_item||'',item:r.item||'',title:r.title,topic:r.topic||'',speakers:Array.isArray(r.speakers)?r.speakers:[],recruit:r.recruit==null?'':String(r.recruit),surveyOn:!!r.survey_on,survey:r.survey||'',
    pm:r.pm||'',adjustNote:r.adjust_note||'',adminRegistered:!!r.admin_registered,priceList:r.price_list,vendorId:r.vendor_id==null?null:r.vendor_id,startTime:r.start_time||'',endTime:r.end_time||'',progress:r.progress||'진행예정',surveyStatus:r.survey_status||'',
    venue:r.venue||'',rentalStart:r.rental_start||'',rentalEnd:r.rental_end||'',onsite:!!r.onsite_support,onsiteReason:r.onsite_reason||'',rebroadcast:!!r.rebroadcast_ok,surveyQ:Array.isArray(r.survey_questions)?r.survey_questions.map(x=>typeof x==='string'?{src:'custom',q:x}:x):[],sqConfirmed:!!r.survey_q_confirmed,sqConfirmedAt:r.survey_q_confirmed_at||'',sqConfirmedBy:r.survey_q_confirmed_by||'',platformId:r.platform_id==null?null:r.platform_id,adm};
}
function toRow(f,key){
  const [date,meal,n]=key.split('_');const p=calcPrice(f);
  return{event_date:date,meal,slot:Number(n),acad:canNonAcad()?f.acad:'학술',type:f.type,mode:f.mode,category:f.cat,lead_item:f.leadItem.trim(),item:f.items.map(x=>x.trim()).filter(Boolean).join(', '),title:f.title.trim(),topic:f.topic.trim(),
    speakers:speakersOut(f),recruit:f.recruit===''?null:parseInt(f.recruit,10),
    survey_on:!!f.surveyOn,survey:f.surveyOn?f.survey:'',pm:f.pm.trim(),price_list:p.ok?p.v:null,start_time:f.startTime||'',end_time:f.endTime||'',
    venue:(f.venue||'').trim(),rental_start:f.rentalStart||'',rental_end:f.rentalEnd||'',onsite_support:!!f.onsite,onsite_reason:f.onsite?(f.onsiteReason||'').trim():'',rebroadcast_ok:!!f.rebroadcast,
    survey_questions:f.surveyOn?surveyQOut(f):[]};
}
function surveyQOut(f){return (f.surveyQ||[]).slice(0,SURVEY_Q[f.survey]||0).map(x=>Object.assign(x.src==='bank'?{src:'bank',id:x.id,group:x.group||null,q:x.q}:{src:'custom',q:(x.q||'').trim()},x.edited?{edited:true}:{})).filter(x=>x.q);}
function ensureSurveyQ(f){f.surveyQ=(f.surveyQ||[]).filter(x=>x&&x.q);}
function speakersOut(f){
  const sym=isSympo(f);const out=[];
  if(sym&&f.chair.mode==='sep'&&(f.chair.spk.trim()||f.chair.aff.trim()))out.push({role:'chair',spk:f.chair.spk.trim(),aff:f.chair.aff.trim()});
  f.speakers.forEach((s,i)=>{
    const o={spk:s.spk.trim(),aff:s.aff.trim()};if(!o.spk&&!o.aff)return;
    if(sym){if((s.topic||'').trim())o.topic=s.topic.trim();if(f.chair.mode==='spk'&&f.chair.idx===i)o.chair=true;}
    out.push(o);
  });
  return out;
}
function formFromApp(x){
  const all=(x.speakers||[]).map(s=>Object.assign({},s));
  const ch=all.find(s=>s.role==='chair');let sp=all.filter(s=>s.role!=='chair').map(s=>({spk:s.spk||'',aff:s.aff||'',topic:s.topic||'',chair:!!s.chair}));
  const ci=sp.findIndex(s=>s.chair);
  const chair=ch?{mode:'sep',idx:-1,spk:ch.spk||'',aff:ch.aff||''}:(ci>=0?{mode:'spk',idx:ci,spk:'',aff:''}:{mode:'none',idx:-1,spk:'',aff:''});
  sp=sp.map(s=>({spk:s.spk,aff:s.aff,topic:s.topic}));
  const f={acad:x.acad,type:normType(x.type),mode:x.mode,company:x.company,cat:x.cat,venue:x.venue||'',rentalStart:x.rentalStart||'',rentalEnd:x.rentalEnd||'',onsite:!!x.onsite,onsiteReason:x.onsiteReason||'',rebroadcast:!!x.rebroadcast,platformId:x.platformId,surveyQ:(x.surveyQ||[]).map(q=>Object.assign({},q)),leadItem:x.leadItem,items:x.item?x.item.split(/\s*,\s*/).filter(Boolean):[''],title:x.title,topic:x.topic,speakers:sp.length?sp:[{spk:'',aff:'',topic:''}],chair,recruit:x.recruit,surveyOn:x.surveyOn,survey:x.survey,pm:x.pm,startTime:x.startTime||'',endTime:x.endTime||''};
  if(!f.items.length)f.items=[''];
  padSympo(f);return f;
}
function padSympo(f){if(isSympo(f))while(f.speakers.length<2)f.speakers.push({spk:'',aff:'',topic:''});}
function errMsg(e,fallback){
  if(!e)return fallback;
  if(e.code==='23505')return'방금 다른 신청이 접수된 슬롯입니다. 다른 빈자리를 선택하세요.';
  if(e.message&&/[가-힣]/.test(e.message))return e.message;
  return fallback;
}

/* ---------- data access ---------- */
let refreshT=null;
function scheduleRefresh(){clearTimeout(refreshT);refreshT=setTimeout(refreshApps,250);}
function fromVendorRow(r){
  const adm={};Object.keys(ADMMAP).forEach(k=>{adm[k]='';});
  adm.time=r.time_text||'';adm.cid=r.cid||'';adm.channel=r.channel||'';adm.place=r.place||'';adm.manager=r.manager||'';adm.pmInternal=r.pm_internal||'';adm.surveyDist=r.survey_dist||'';adm.replay=r.replay||'';
  return{id:r.slot_key,key:r.slot_key,date:r.event_date,meal:r.meal,slot:r.slot,company:r.company,userId:null,applicant:'',status:r.status,acad:r.acad,type:r.type,mode:r.mode,cat:r.category||'',
    leadItem:r.lead_item||'',item:r.item||'',title:r.title,topic:r.topic||'',speakers:Array.isArray(r.speakers)?r.speakers:[],recruit:r.recruit==null?'':String(r.recruit),surveyOn:!!r.survey_on,survey:r.survey||'',
    pm:r.pm||'',adjustNote:r.adjust_note||'',adminRegistered:false,priceList:null,vendorId:null,startTime:r.start_time||'',endTime:r.end_time||'',progress:r.progress||'진행예정',surveyStatus:r.survey_status||'',adm};
}
async function loadPlatforms(){
  const [a,b]=await Promise.all([sb.from('platforms').select('*').order('id'),sb.from('slot_platforms').select('*')]);
  if(!a.error)S.platforms=a.data;if(!b.error){S.slotPf={};b.data.forEach(r=>{S.slotPf[r.slot]=r.platform_id;});}
  if(S.tab==='cal'&&$('cal')){renderCal();renderLegend();}
  if(S.tab==='vendors')renderVendorsPage();
}
async function loadBank(){
  const [c,i,b]=await Promise.all([sb.from('survey_clients').select('*').order('client_id'),sb.from('survey_bank_items').select('client_id,item_id,group_id,subject,qtype,description').order('item_id',{ascending:false}).limit(5000),sb.from('survey_bank').select('*').order('id',{ascending:false}).limit(3000)]);
  try{const g=await sb.from('survey_bank_groups').select('*').order('group_id');if(!g.error&&g.data)S.sbGroups=g.data;}catch(e){}
  if(!c.error)S.sbClients=c.data;if(!i.error)S.sbItems=i.data;if(!b.error)S.bank=b.data;
  if(S.tab==='survey')renderSurveyPage();
}
const clientOf=co=>(S.sbClients||[]).find(c=>c.company===co&&c.active);
async function loadVendors(){const r=await sb.from('vendors').select('*').order('name');if(!r.error)S.vendors=r.data;}
const vendorName=(id)=>{const v=S.vendors.find(x=>x.id===id);return v?v.name:'';};
/* Supabase는 한 번에 최대 1,000행만 돌려주므로 1,000행씩 나눠서 모두 불러옴 */
async function fetchAll(mk){let out=[];for(let i=0;i<100000;i+=1000){const r=await mk().range(i,i+999);if(r.error)return r;out=out.concat(r.data||[]);if(!r.data||r.data.length<1000)break;}return {data:out,error:null};}
async function refreshApps(){
  if(!S.me)return;
  if(isVendor()){
    const [a,l]=await Promise.all([sb.rpc('vendor_seminars'),fetchAll(()=>sb.from('slot_locks').select('slot_key').order('slot_key'))]);
    if(a.error||l.error){toast('일정 데이터를 불러오지 못했습니다. 새로고침해 주세요.');return;}
    S.apps={};a.data.forEach(r=>{if(r.progress!=='취소')S.apps[r.slot_key]=fromVendorRow(r);});
    S.locks=new Set(l.data.map(x=>x.slot_key));
    if(S.view!=='app')return;
    if(S.tab==='cal'){renderCal();renderSummary();if(S.sel)selectSlot(S.sel);}else if(S.tab==='mine')renderMine();
    return;
  }
  const sel=isAdmin()?'*, application_admin(*)':'*';
  const [a,l]=await Promise.all([fetchAll(()=>sb.from('applications').select(sel).order('event_date').order('slot_key')),fetchAll(()=>sb.from('slot_locks').select('slot_key').order('slot_key'))]);
  if(a.error||l.error){toast('일정 데이터를 불러오지 못했습니다. 새로고침해 주세요.');return;}
  const prev=S.apps;S.apps={};a.data.forEach(r=>{S.apps[r.slot_key]=fromRow(r);});
  S.locks=new Set(l.data.map(x=>x.slot_key));
  if(S.view!=='app')return;
  if(S.tab==='cal'){renderCal();renderSummary();
    if(S.sel){const was=prev[S.sel],now=S.apps[S.sel];
      if(S.mode==='form'&&!S.editing&&(now||S.locks.has(S.sel)))selectSlot(S.sel);
      else if(S.mode!=='form'&&JSON.stringify(was)!==JSON.stringify(now)){if(was&&!now)closePanel();else selectSlot(S.sel);}}}
  else if(S.tab==='mine')renderMine();
  else if(S.tab==='all'&&!S.drawer)renderLedger();
}
async function loadNotis(){
  const r=await sb.from('notifications').select('*').eq('user_id',S.me.id).order('created_at',{ascending:false}).limit(100);
  if(r.error)return;
  S.notis=r.data.map(n=>({id:n.id,text:n.text,key:n.slot_key,kind:n.kind,read:n.read,at:Date.parse(n.created_at)}));
  renderTop();if(S.tab==='noti')renderNoti();
}
function subscribe(){
  if(S.chan)sb.removeChannel(S.chan);
  let ch=sb.channel('dv-'+S.me.id)
    .on('postgres_changes',{event:'*',schema:'public',table:'applications'},scheduleRefresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'slot_locks'},scheduleRefresh)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+S.me.id},(p)=>{
      const n=p.new;alertNew({id:n.id,text:n.text,key:n.slot_key,kind:n.kind});loadNotis();});
  if(isAdmin())ch=ch.on('postgres_changes',{event:'*',schema:'public',table:'application_admin'},scheduleRefresh);
  S.chan=ch.subscribe();
  clearInterval(S.vpoll);if(isVendor())S.vpoll=setInterval(()=>{if(!document.hidden)refreshApps();},60000);
}

/* ---------- alerts: 화면 팝업 · 알림음 · 윈도우(브라우저) 알림 ---------- */
let actx=null;
function unlockAudio(){try{if(!actx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)actx=new AC();}if(actx&&actx.state==='suspended')actx.resume();}catch(e){}}
function chime(){try{unlockAudio();if(!actx)return;const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.setValueAtTime(880,t);o.frequency.setValueAtTime(1175,t+0.13);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.18,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+0.45);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+0.47);}catch(e){}}
function loadPref(){try{const v=JSON.parse(localStorage.getItem('dv_noti_pref')||'null');if(v)return Object.assign({pop:true,sound:true,desktop:true},v);}catch(e){}return{pop:true,sound:true,desktop:true};}
function savePref(){try{localStorage.setItem('dv_noti_pref',JSON.stringify(S.pref));}catch(e){}}
S.pref=loadPref();
const canDesktop=()=>('Notification' in window);
function showPop(n){
  const host=$('pops');if(!host)return;const el=document.createElement('div');el.className='pop';el.setAttribute('role','status');
  el.innerHTML='<div class="pt"><span class="kchip k-'+esc(n.kind||'x')+'">'+esc(KIND[n.kind]||'알림')+'</span><button type="button" class="px" aria-label="알림 닫기">×</button></div><div class="pm">'+esc(n.text)+'</div>'+(n.key?'<div><button type="button" class="btn sm" data-goto="'+esc(n.key)+'">보기</button></div>':'');
  el.querySelector('.px').addEventListener('click',()=>el.remove());
  el.addEventListener('click',(e)=>{if(e.target.closest('[data-goto]'))el.remove();});
  host.prepend(el);while(host.children.length>3)host.lastChild.remove();
  setTimeout(()=>{el.remove();},9000);
}
function desktopNotify(n){
  if(!S.pref.desktop||!canDesktop()||Notification.permission!=='granted')return;
  try{const nt=new Notification('닥터빌 세미나 · '+(KIND[n.kind]||'알림'),{body:n.text,tag:'dv-'+(n.id||Date.now())});
    nt.onclick=()=>{window.focus();if(n.key)gotoSlot(n.key);nt.close();};}catch(e){}
}
function alertNew(n){if(S.pref.pop)showPop(n);if(S.pref.sound)chime();if(document.hidden||!S.pref.pop)desktopNotify(n);}

/* ---------- header ---------- */
function renderTop(){
  document.body.classList.toggle('in',!!S.me);
  let h='<div class="brand"><i class="lg" aria-hidden="true"></i><div>DoctorVille<span>'+(APP==='admin'?'세미나 관리자':'세미나 신청')+'</span></div></div>';
  if(S.me){
    const unread=S.notis.filter(n=>!n.read).length;
    const tab=(id,label,ic,extra)=>'<button type="button" data-tab="'+id+'"'+(S.tab===id?' aria-current="page"':'')+'>'+IC[ic]+'<span class="nl">'+label+'</span>'+(extra||'')+'</button>';
    const cnt=n=>n?'<span class="cnt">'+n+'</span>':'';
    h+='<nav class="nav" aria-label="메뉴">'+(APP==='admin'?tab('cal','일정 관리','cal')+tab('all','전체 신청 현황','table')+tab('vendors','진행업체','truck')+tab('survey','심층 피드백 문항','quiz')+tab('members','회원 관리','users'):isVendor()?tab('cal','배정 일정','cal')+tab('mine','배정 목록','list'):tab('cal','일정 신청','cal')+tab('mine','내 신청 현황','list',cnt(Object.keys(S.apps).length)))+tab('noti','알림','bell',cnt(unread))+'</nav>';
    h+='<div class="me"><i>'+esc((S.me.name||'?').slice(0,1))+'</i><div><b>'+esc(S.me.name)+'</b><span>'+esc(S.me.company)+(isAdmin()?' · 관리자':isVendor()?' · 외주사':'')+'</span></div><button type="button" class="out" data-act="logout" title="로그아웃" aria-label="로그아웃">'+IC.out+'</button></div>';
  }
  $('topbar').innerHTML=h;
}
/* ---------- auth ---------- */
const OTP_LEN=8;
// 메일 발송(SMTP) 설정 확인 전까지만 관리자 아이디 로그인을 임시로 허용. 확인 후 false 로 바꿔 제거.
const ADMIN_PW_FALLBACK=true;
function renderAdminLogin(){
  const o=S.otp||(S.otp={email:'',step:'email',until:0});
  let h='<div class="auth"><form class="card" id="otpForm" novalidate><h1>관리자 로그인</h1>';
  if(o.step==='email'){
    h+='<p class="sub" style="margin:0">등록된 관리자 메일 주소를 입력하면 '+OTP_LEN+'자리 인증번호를 보내드립니다.</p>'
     +'<div class="fld"><label for="otp-mail">메일 주소</label><input id="otp-mail" type="email" autocomplete="email" inputmode="email" placeholder="name@mcircle.biz" value="'+esc(o.email)+'" required></div>'
     +(S.err?'<div class="err" role="alert">'+esc(S.err)+'</div>':'')
     +'<button class="btn primary" type="submit" id="otp-btn">인증번호 받기</button>';
  }else{
    const left=Math.max(0,Math.ceil((o.until-Date.now())/1000));
    h+='<p class="sub" style="margin:0"><b>'+esc(o.email)+'</b>(으)로 보낸 '+OTP_LEN+'자리 인증번호를 입력하세요. 메일이 보이지 않으면 스팸함도 확인해 주세요.</p>'
     +'<div class="fld"><label for="otp-code">인증번호</label><input id="otp-code" class="otpin" inputmode="numeric" autocomplete="one-time-code" maxlength="'+OTP_LEN+'" pattern="[0-9]*" placeholder="'+'0'.repeat(OTP_LEN)+'" required></div>'
     +(S.err?'<div class="err" role="alert">'+esc(S.err)+'</div>':'')
     +'<button class="btn primary" type="submit" id="otp-btn">로그인</button>'
     +'<div style="display:flex;gap:12px;align-items:center;font-size:13px;color:var(--ink-2);flex-wrap:wrap"><button type="button" class="link" data-act="otpResend"'+(left?' disabled':'')+' id="otp-resend">'+(left?'재발송 ('+left+'초)':'인증번호 다시 받기')+'</button><button type="button" class="link" data-act="otpBack">메일 주소 바꾸기</button></div>';
  }
  if(ADMIN_PW_FALLBACK)h+='<div style="border-top:1px solid var(--line-2);padding-top:10px;font-size:12px;color:var(--ink-3)">메일 인증 준비 기간 동안만: <button type="button" class="link" data-act="pwLogin">아이디로 로그인(임시)</button></div>';
  h+='</form></div>';
  $('main').innerHTML=h;
  const f=$('otp-code')||$('otp-mail');f&&f.focus();
  clearInterval(S.otpT);if(o.step==='code'&&o.until>Date.now())S.otpT=setInterval(()=>{const b=$('otp-resend');if(!b){clearInterval(S.otpT);return;}const l=Math.max(0,Math.ceil((o.until-Date.now())/1000));b.textContent=l?'재발송 ('+l+'초)':'인증번호 다시 받기';b.disabled=!!l;if(!l)clearInterval(S.otpT);},1000);
}
function otpErr(e){
  const m=((e&&e.message)||'')+' '+((e&&e.code)||'');
  if(/database error|saving new user|관리자 메일|signups? not allowed|otp_disabled/i.test(m))return'등록된 관리자 메일이 아닙니다. 관리자 초대를 받은 메일로 입력하세요.';
  if(/rate|too many|security purposes|429/i.test(m))return'인증 요청이 너무 잦습니다. 잠시 후 다시 시도하세요.';
  if(/not authorized|smtp|sending|email address/i.test(m))return'인증 메일을 보내지 못했습니다. 메일 발송 설정(SMTP)을 확인해야 합니다. 운영 담당자에게 문의하세요.';
  if(/expired|invalid|token/i.test(m))return'인증번호가 맞지 않거나 만료되었습니다. 다시 확인하거나 재발송하세요.';
  return'처리하지 못했습니다. 잠시 후 다시 시도하세요.';
}
async function sendOtp(){
  const o=S.otp;const email=(($('otp-mail')&&$('otp-mail').value)||o.email||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){S.err='메일 주소를 정확히 입력하세요.';renderAdminLogin();return;}
  o.email=email;const b=$('otp-btn');if(b)b.disabled=true;
  const r=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:true,data:{admin_otp:true}}});
  if(r.error){S.err=otpErr(r.error);renderAdminLogin();return;}
  S.err='';o.step='code';o.until=Date.now()+60000;renderAdminLogin();toast('인증번호를 보냈습니다.');
}
async function verifyOtp(){
  const o=S.otp;const code=($('otp-code').value||'').replace(/\D/g,'');
  if(code.length!==OTP_LEN){S.err=OTP_LEN+'자리 숫자를 입력하세요.';renderAdminLogin();return;}
  $('otp-btn').disabled=true;
  const r=await sb.auth.verifyOtp({email:o.email,token:code,type:'email'});
  if(r.error||!r.data||!r.data.user){S.err=otpErr(r.error||{message:'invalid'});renderAdminLogin();return;}
  const c=await sb.rpc('claim_admin');
  if(c.error){await sb.auth.signOut();S.err=errMsg(c.error,'관리자 권한을 확인하지 못했습니다.');o.step='email';renderAdminLogin();return;}
  S.err='';S.otp=null;clearInterval(S.otpT);await enter(r.data.user);
}
function renderLogin(){
  const admin=APP==='admin';
  if(admin&&!(ADMIN_PW_FALLBACK&&S.pwMode))return renderAdminLogin();
  $('main').innerHTML='<div class="auth"><form class="card" id="loginForm" novalidate>'
  +'<h1>'+(admin?'관리자 로그인':'로그인')+'</h1><p class="sub" style="margin:0">'+(admin?'관리자 권한이 있는 계정만 이용할 수 있습니다.':'소속 회사의 세미나 일정만 상세히 보입니다.')+'</p>'
  +'<div class="fld"><label for="li-id">아이디</label><input id="li-id" autocomplete="username" required></div>'
  +'<div class="fld"><label for="li-pw">비밀번호</label><input id="li-pw" type="password" autocomplete="current-password" required></div>'
  +(S.err?'<div class="err" role="alert">'+esc(S.err)+'</div>':'')
  +'<button class="btn primary" type="submit" id="li-btn">로그인</button>'
  +(admin?'<button type="button" class="link" data-act="otpLogin" style="align-self:flex-start">메일 인증으로 로그인</button>':'<div style="display:flex;gap:6px;align-items:center;font-size:13px;color:var(--ink-2)">계정이 없으신가요? <button type="button" class="link" data-act="goSignup">회원가입</button></div>')
  +'</form></div>';
}
async function loadCustomCos(){
  const r=await sb.from('companies').select('name').limit(5000);
  S.customCos=r.error?[]:r.data.map(x=>x.name);
  if(S.view==='signup'&&!S.su.coSel)renderCoPicker();
}
function renderSignup(){
  S.su={coMode:'search',coQ:'',coSel:''};
  $('main').innerHTML='<div class="auth"><form class="card" id="signupForm" novalidate>'
  +'<h1>회원가입</h1>'
  +'<div class="fld"><label for="su-id">아이디 <span class="req-mark">*</span></label><input id="su-id" placeholder="영문 소문자·숫자 4~20자" autocomplete="username"></div>'
  +'<div class="row2"><div class="fld"><label for="su-pw">비밀번호 <span class="req-mark">*</span></label><input id="su-pw" type="password" placeholder="8자 이상" autocomplete="new-password"></div>'
  +'<div class="fld"><label for="su-pw2">비밀번호 확인 <span class="req-mark">*</span></label><input id="su-pw2" type="password" autocomplete="new-password"></div></div>'
  +'<div class="fld"><label for="su-name">이름 <span class="req-mark">*</span></label><input id="su-name"></div>'
  +'<div class="fld"><span class="lbl">회사(소속) <span class="req-mark">*</span></span><div class="copick" id="coPicker"></div></div>'
  +'<div class="row2"><div class="fld"><label for="su-dept">부서</label><input id="su-dept"></div>'
  +'<div class="fld"><label for="su-mail">이메일 <span class="req-mark">*</span></label><input id="su-mail" type="email" placeholder="알림 메일을 받을 주소" autocomplete="email"></div></div>'
  +'<div class="err" role="alert" id="su-err" hidden></div>'
  +'<button class="btn primary" type="submit" id="su-btn">가입하고 로그인</button>'
  +'<button type="button" class="link" data-act="goLogin" style="align-self:flex-start">로그인으로 돌아가기</button>'
  +'</form></div>';
  renderCoPicker();loadCustomCos();
}
function coMatches(q){
  q=q.trim().toLowerCase().replace(/\s+/g,'');if(!q)return[];
  const all=PHARMA.map(n=>({n,src:'제약사 목록'})).concat(S.customCos.filter(n=>!PHARMA.includes(n)).map(n=>({n,src:'직접입력 등록'})));
  return all.filter(o=>o.n.toLowerCase().replace(/\s+/g,'').includes(q)).slice(0,10);
}
function renderCoResults(){
  const el=$('coResults');if(!el)return;const q=S.su.coQ;
  if(!q.trim()){el.innerHTML='<div class="none">회사명을 입력하면 목록에서 찾습니다.</div>';return;}
  const r=coMatches(q);
  el.innerHTML=(r.length?r.map(o=>'<button type="button" data-co="'+esc(o.n)+'"><span>'+esc(o.n)+'</span><span class="src">'+o.src+'</span></button>').join(''):'<div class="none">검색 결과가 없습니다.</div>')
   +'<button type="button" data-act="coCustom"><span>찾는 회사가 없나요? <b>직접 입력</b></span><span class="src">'+esc(q.trim())+'</span></button>';
}
function renderCoPicker(){
  const el=$('coPicker');if(!el)return;const su=S.su;
  if(su.coSel){el.innerHTML='<div class="cochip"><span><b>'+esc(su.coSel)+'</b>'+(su.coMode==='custom'?' <span style="font-size:12px;color:var(--ink-3)">· 직접 입력</span>':'')+'</span><button type="button" class="btn sm" data-act="coChange">변경</button></div>';return;}
  if(su.coMode==='custom'){
    el.innerHTML='<input id="su-co-custom" aria-label="회사명 직접 입력" placeholder="회사명을 정확히 입력하세요" value="'+esc(su.coQ)+'" style="height:40px;border:1px solid var(--line);border-radius:8px;padding:0 12px;background:var(--surface);color:var(--ink)">'
     +'<div style="display:flex;gap:8px"><button type="button" class="btn primary sm" data-act="coCustomOk">이 이름으로 사용</button><button type="button" class="btn sm" data-act="coSearch">목록에서 검색</button></div>'
     +'<span style="font-size:12px;color:var(--ink-3)">직접 입력한 회사명은 다음 가입자의 검색 목록에 추가됩니다.</span>';
    $('su-co-custom').focus();return;
  }
  el.innerHTML='<input id="su-co-q" type="search" aria-label="제약사 검색" placeholder="제약사명 검색 (예: 한미, 종근당)" value="'+esc(su.coQ)+'" autocomplete="off" style="height:40px;border:1px solid var(--line);border-radius:8px;padding:0 12px;background:var(--surface);color:var(--ink)"><div class="coresults" id="coResults"></div>';
  renderCoResults();
}
async function loadProfile(uid){const r=await sb.from('profiles').select('*').eq('id',uid).single();return r.error?null:r.data;}
async function doLogin(id,pw){
  id=(id||'').trim().toLowerCase();
  if(!id||!pw){S.err='아이디와 비밀번호를 입력하세요.';renderLogin();return;}
  if(!/^[a-z0-9]{3,20}$/.test(id)){S.err='아이디 또는 비밀번호가 올바르지 않습니다.';renderLogin();return;}
  $('li-btn').disabled=true;
  const r=await sb.auth.signInWithPassword({email:idEmail(id),password:pw});
  if(r.error){S.err=/confirm/i.test(r.error.message)?'이메일 확인이 필요한 계정입니다. 관리자에게 문의하세요.':'아이디 또는 비밀번호가 올바르지 않습니다.';renderLogin();return;}
  await enter(r.data.user);
}
async function enter(user){
  let p=await loadProfile(user.id);
  if(!p){const c=await sb.rpc('claim_admin');if(!c.error)p=await loadProfile(user.id);}
  if(!p){await sb.auth.signOut();S.err='회원 정보를 찾을 수 없습니다. 관리자에게 문의하세요.';renderLogin();return;}
  if(p.status==='suspended'){await sb.auth.signOut();S.err='이용이 정지된 계정입니다. 운영팀에 문의하세요.';renderLogin();return;}
  if(APP==='admin'&&p.role!=='admin'){await sb.auth.signOut();S.err='관리자 권한이 없는 계정입니다.';renderLogin();return;}
  /* [통합 업무 포털] 관리자도 신청 사이트에 로그인 가능 (관리자 권한 그대로 표시) */
  startSession(p);
}
async function doSignup(){
  const v=(id)=>($(id).value||'').trim();
  const fail=(m)=>{const e=$('su-err');e.textContent=m;e.hidden=false;$('su-btn').disabled=false;};
  const id=v('su-id').toLowerCase(),pw=$('su-pw').value,pw2=$('su-pw2').value,name=v('su-name'),co=S.su.coSel.trim();
  if(!/^[a-z0-9]{4,20}$/.test(id))return fail('아이디는 영문 소문자와 숫자 4~20자로 입력하세요.');
  if(pw.length<8)return fail('비밀번호는 8자 이상 입력하세요.');
  if(pw!==pw2)return fail('비밀번호 확인이 일치하지 않습니다.');
  if(!name)return fail('이름을 입력하세요.');
  if(!co)return fail('회사(소속)를 검색해 선택하거나 직접 입력하세요.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('su-mail')))return fail('신청 접수·확정 안내 메일을 받을 이메일을 정확히 입력하세요.');
  $('su-btn').disabled=true;
  const r=await sb.auth.signUp({email:idEmail(id),password:pw,options:{data:{login_id:id,name,company:co,company_source:PHARMA.includes(co)?'list':'custom',dept:v('su-dept'),contact_email:v('su-mail')}}});
  if(r.error){
    const m=r.error.message||'';
    return fail(/already|registered|exists/i.test(m)?'이미 사용 중인 아이디입니다.':/password/i.test(m)?'비밀번호가 보안 기준에 맞지 않습니다. 더 길게 입력하세요.':/rate|limit/i.test(m)?'가입 요청이 많습니다. 잠시 후 다시 시도하세요.':'가입하지 못했습니다: '+m);
  }
  if(!r.data.session)return fail('가입은 되었지만 이메일 확인 설정이 켜져 있어 로그인할 수 없습니다. Supabase에서 "Confirm email"을 꺼 주세요.');
  toast('가입이 완료되었습니다.');await enter(r.data.user);
}
function startSession(p){
  S.me=p;S.err='';S.view='app';S.tab='cal';S.sel=null;S.mode=null;S.apps={};S.locks=new Set();
  renderTop();renderApp();loadPlatforms();if(!isVendor()){loadPrices();loadBank();}if(isAdmin())loadVendors().then(()=>{if(S.tab==='all')renderLedger();});refreshApps();loadNotis();subscribe();
}
async function logout(){
  if(S.chan){sb.removeChannel(S.chan);S.chan=null;}
  clearInterval(S.vpoll);
  await sb.auth.signOut();
  S.me=null;S.view='login';S.apps={};S.notis=[];S.err='';S.drawer=null;$('drawerHost').innerHTML='';renderTop();renderLogin();
}

/* ---------- calendar ---------- */
function renderApp(){
  if(S.tab==='cal'){
    $('main').innerHTML='<div class="top"><h1 id="mlabel"></h1><div class="ar"><button type="button" class="ic" data-act="prevM" aria-label="이전 달">'+IC.l+'</button><button type="button" class="ic" data-act="nextM" aria-label="다음 달">'+IC.r+'</button></div><div class="sumline" id="summary"></div>'+(isAdmin()?'<div class="shsync" id="shsync"></div>':'')+'</div>'
    +'<div class="cbar">'+(isVendor()?'':'<div class="filt" role="group" aria-label="골라 보기" id="filt"></div>')+'<div class="leg" id="legend"></div></div>'
    +'<div class="calscroll"><div class="cal2" id="cal"></div></div>'
    +'<div class="pscrim" id="pscrim"></div><aside class="panel" id="panel" role="dialog" aria-modal="true" aria-label="세미나 신청 · 상세" inert></aside>';
    if(false)$('main').innerHTML='<div class="toolbar"><div><h1>'+(APP==='admin'?'라이브세미나 · 웹심포지움 일정 관리':isVendor()?esc(S.me.company)+' 배정 세미나 일정':'라이브세미나 · 웹심포지움 일정 신청')+'</h1>'
    +'<p class="sub">'+(isVendor()?'외주사 계정은 세미나를 신청할 수 없으며, 배정된 세미나만 상세 내용이 표시됩니다. 다른 일정은 흐리게 가려집니다.':'점심 · 저녁 각 5개 슬롯 중 위 3개는 닥터빌 송출, 아래 2개는 외부 플랫폼 단독 송출 슬롯입니다. 닥터빌 3칸이 모두 차면 ‘닥터빌 마감’으로 표시되며, 외부 플랫폼 슬롯은 계속 신청할 수 있습니다.'+(APP==='admin'?' 슬롯을 눌러 상태를 바꾸거나 직접 등록하세요.':' 타사 일정은 ‘세미나 확정’으로만 표시됩니다.'))+'</p></div>'
    +'<div class="monthnav"><button type="button" class="iconbtn" data-act="prevM" aria-label="이전 달"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>'
    +'<div class="m" id="mlabel"></div>'
    +'<button type="button" class="iconbtn" data-act="nextM" aria-label="다음 달"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div></div>'
    +'<div class="summary" id="summary"></div>'
    +'<div class="split"><section class="calbox" aria-label="세미나 달력"><div class="legend" id="legend"></div><div class="calscroll"><div class="grid" id="cal"></div></div></section>'
    +'<aside class="panel" id="panel" aria-live="polite"></aside></div>';
    renderLegend();renderSummary();renderCal();renderPanel();if(isAdmin()){renderSheetSync();loadSheetRun();}
  }else if(S.tab==='mine')renderMine();
  else if(S.tab==='all')renderLedgerShell();
  else if(S.tab==='members')renderMembersShell();
  else if(S.tab==='vendors')renderVendorsPage();
  else if(S.tab==='survey'){renderSurveyPage();loadBank();loadSyncLog();}
  else renderNoti();
}
/* ---------- 구글 시트 → 사이트 반영 (관리자) ---------- */
async function loadSheetRun(){if(!isAdmin())return;const r=await sb.from('sheet_import_runs').select('id,status,added,skipped,result,created_at,finished_at,manual').order('id',{ascending:false}).limit(1);if(!r.error){S.shRun=r.data[0]||null;renderSheetSync();}}
function renderSheetSync(){
  const el=$('shsync');if(!el)return;const r=S.shRun;let info;
  const ft=v=>{const t=new Date(v);return (t.getMonth()+1)+'/'+t.getDate()+' '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0');};
  if(S.shBusy)info='시트에서 가져오는 중…';
  else if(!r)info='매일 09:00 자동 반영';
  else if(r.status==='done')info='마지막 반영 '+ft(r.finished_at||r.created_at)+' · 신규 '+r.added+'건';
  else if(r.status==='error')info='반영 실패 '+ft(r.finished_at||r.created_at)+(r.result&&r.result.error?' ('+esc(r.result.error)+')':'');
  else info='반영 중…';
  el.innerHTML='<span class="shinfo" title="구글 시트에 새로 적은 일정을 가져옵니다. 매일 오전 9시에 자동으로 반영됩니다.">'+info+'</span><button type="button" class="btn sm" data-act="sheetImport"'+(S.shBusy?' disabled':'')+'>시트 반영</button>';
}
async function sheetImport(){
  if(S.shBusy)return;S.shBusy=true;renderSheetSync();
  try{
    const s=await sb.rpc('sheet_import_start');if(s.error)throw s.error;
    let res=null;
    for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,3000));const c=await sb.rpc('sheet_import_check',{p_id:s.data});if(c.error)throw c.error;res=c.data;if(res&&res.status!=='pending')break;}
    if(!res||res.status==='pending')toast('시트 응답이 늦어지고 있습니다. 잠시 후 다시 확인하세요.');
    else if(res.status==='error')toast('시트 반영 실패: '+((res.result&&res.result.error)||'알 수 없는 오류'));
    else{const rs=res.result||{},ns=(rs.nospace||[]).length,fl=(rs.failed||[]).length;
      toast('시트 반영 완료 · 신규 '+res.added+'건'+(ns?' · 빈 자리 없음 '+ns+'건':'')+(fl?' · 등록 실패 '+fl+'건':''));
      if(res.added)await refreshApps();}
  }catch(e){toast('시트 반영 실패: '+(e.message||e));}
  S.shBusy=false;await loadSheetRun();
}
function renderLegend(){
  const el=$('legend');if(!el)return;
  el.innerHTML='<span><i class="lgd" style="background:var(--lun)"></i>점심</span><span><i class="lgd" style="background:var(--din)"></i>저녁</span><span><i class="lgd lgw"></i>확정 전</span><span><i class="lg" aria-hidden="true"></i>닥터빌</span><span>'+IC.ex+'외부 플랫폼 단독</span>';
}
function renderSummary(){
  const el=$('summary');if(!el)return;
  const c={req:0,rev:0,ok:0,adj:0};Object.values(S.apps).forEach(a=>{if(a.progress!=='취소'&&c[a.status]!=null)c[a.status]++;});
  el.innerHTML='<span class="sl">'+(isAdmin()?'전체':isVendor()?'배정':'내 회사')+'</span>'+['req','rev','adj','ok'].map(k=>'<span>'+ST[k].label+' <b>'+c[k]+'</b></span>').join('');
}
function weeksOf(y,m){
  const last=new Date(y,m+1,0).getDate();const weeks=[];let cur=null;
  for(let d=1;d<=last;d++){const dt=new Date(y,m,d);const w=dt.getDay();if(w===0||w===6)continue;
    if(!cur||w===1){cur=[null,null,null,null,null];weeks.push(cur);}cur[w-1]=dt;}
  return weeks;
}
function pfMark(n,a){if(Number(n)<=3||Number(n)>5)return'<i class="lg" aria-hidden="true"></i>';const p=pfFor(n,a);if(p&&p.logo_url)return'<img class="pfl" src="'+esc(p.logo_url)+'" alt="" title="'+esc(p.name)+'">';return IC.ex;}
function bar(ds,meal,n,past){
  const key=ds+'_'+meal+'_'+n,a=S.apps[key],F=S.filt||'all',c=n===4?' n4':'',taken=S.locks.has(key);
  const pf=pfFor(n,a),pfName=n<=3?'닥터빌':n>5?'관리자 추가 일정':(pf?pf.name:'외부 플랫폼');
  if(a){
    const own=!isAdmin()&&!isVendor();
    const pg={'취소':'취소','연기':'연기','진행완료':'완료'}[a.progress]||'';
    const st=pg||(a.status==='ok'?'':ST[a.status].label);
    const dim=F==='free'||(F==='wait'&&a.status==='ok');
    const item=a.leadItem||a.item||a.title;
    const title=slotLabel(key)+(timeText(a)?' '+timeText(a):'')+' · '+pfName+' · '+ST[a.status].label+(a.progress&&a.progress!=='진행예정'?' · '+a.progress:'')+' · '+a.type+' · '+a.company+' · '+a.title;
    return '<button type="button" class="ev i m-'+meal+(a.status==='ok'?'':' w')+(own?' own':'')+c+(dim?' dim':'')+(S.sel===key?' on':'')+'" data-key="'+key+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+pfMark(n,a)+'<span class="h">'+esc(a.startTime||'')+'</span><span class="y">'+typeShort(a.type)+'</span>'+(st?'<span class="st">'+esc(st)+'</span>':'')+'<span class="t">'+esc(a.company+' '+item)+'</span></button>';
  }
  const dimO=F!=='all';
  if(taken&&isVendor())return '<div class="ev s-oth'+c+'" title="배정되지 않은 일정">'+pfMark(n)+'<span class="t">배정되지 않은 일정</span></div>';
  if(taken)return '<div class="ev s-oth'+c+(dimO?' dim':'')+'" title="'+esc(slotLabel(key))+' · 세미나 확정">'+pfMark(n)+'<span class="t">세미나 확정</span></div>';
  if(past){
    if(isAdmin())return '<button type="button" class="ev s-no'+c+(dimO?' dim':'')+'" data-key="'+key+'" aria-label="'+esc(slotLabel(key))+' · 지난 날짜 (관리자 등록)">'+pfMark(n)+'<span class="t">신청 마감</span></button>';
    return '<div class="ev s-no'+c+(dimO?' dim':'')+'">'+pfMark(n)+'<span class="t">신청 마감</span></div>';
  }
  const lab=slotLabel(key)+' · '+pfName+(n>3?' 단독 송출':'')+' 빈자리'+(isVendor()?'':', 신청');
  return '<button type="button" class="ev s-emp'+c+(F==='mine'||F==='wait'?' dim':'')+(S.sel===key?' on':'')+'" data-key="'+key+'"'+(isVendor()?' disabled':'')+' title="'+esc(lab)+'" aria-label="'+esc(lab)+'">'+pfMark(n)+'<span class="t">빈자리</span></button>';
}
function renderCal(){
  const el=$('cal');if(!el)return;
  $('mlabel').textContent=S.y+'년 '+(S.m+1)+'월';
  const fl=$('filt');if(fl){const L=isAdmin()?[['all','전체'],['free','빈자리'],['wait','확정 대기']]:[['all','전체'],['free','빈자리'],['mine','내 신청']];fl.innerHTML=L.map(([k,x])=>'<button type="button" data-filt="'+k+'" aria-pressed="'+((S.filt||'all')===k)+'">'+x+'</button>').join('');}
  const sd=S.sel&&S.sel.slice(0,10);
  let h=DOW.map(d=>'<div class="cw">'+d+'</div>').join('');
  weeksOf(S.y,S.m).forEach(w=>w.forEach((dt,i)=>{
    const f=i?'':' mo1';
    if(!dt){h+='<div class="cd off'+f+'"></div>';return;}
    const ds=ymd(dt),past=ds<todayStr;
    h+='<div class="cd'+f+(past?' shut':'')+(sd===ds?' sel':'')+'"><div class="ch0"><b>'+dt.getDate()+'</b><small>'+(ds===todayStr?'오늘':'')+'</small></div>';
    ['L','D'].forEach(m=>{const n=leftDv(ds,m);
      h+='<div class="mh '+m+'">'+(m==='L'?'점심':'저녁')+(past||isVendor()?'':'<small class="'+(n?'':'full')+'">'+(n?n+'자리':'닥터빌 마감')+'</small>')+'</div>';
      for(let k=1;k<=5;k++)h+=bar(ds,m,k,past);
      if(isAdmin())for(let k=6;k<=9;k++)if(S.apps[ds+'_'+m+'_'+k])h+=bar(ds,m,k,past);});
    h+='</div>';
  }));
  el.innerHTML=h;
  if(isAdmin()){let wx=$('wkx');if(!wx){wx=document.createElement('div');wx.id='wkx';wx.className='wkx';el.parentNode.after(wx);}
    const wk=Object.keys(S.apps).filter(k=>{const d=new Date(k.slice(0,10)+'T00:00:00');return S.apps[k].progress!=='취소'&&d.getFullYear()===S.y&&d.getMonth()===S.m&&(d.getDay()===0||d.getDay()===6);}).sort((a,b)=>sortKey(a)<sortKey(b)?-1:1);
    wx.innerHTML=wk.length?'<div class="wkh">주말 일정 <span>관리자만 보입니다</span></div>'+wk.map(k=>{const [ds,m,n]=k.split('_');return '<div class="wkr"><span class="wkd">'+esc(dLabel(ds))+'</span>'+bar(ds,m,Number(n),ds<todayStr)+'</div>';}).join(''):'';}
}
function blankForm(key){
  const meal=key.split('_')[1],n=Number(key.split('_')[2]);
  const f={acad:'학술',type:'',mode:'생방송',company:isAdmin()?'대웅제약':S.me.company,cat:'',leadItem:'',items:[''],title:'',topic:'',speakers:[{spk:'',aff:'',topic:''}],chair:{mode:'none',idx:-1,spk:'',aff:''},recruit:'7000',surveyOn:false,survey:'',surveyQ:[],pm:isAdmin()?'':(S.me.name||''),
    startTime:START_T[meal],endTime:'',venue:'',rentalStart:'',rentalEnd:'',onsite:false,onsiteReason:'',rebroadcast:false,platformId:n>=4?((S.slotPf||{})[n]||null):null};
  return f;
}
function selectSlot(key){
  S.sel=key;S.err='';S.confirmCancel=false;S.editing=false;S.step=1;S.maxStep=1;
  if(isVendor()&&!S.apps[key]){S.sel=null;S.mode=null;renderCal();renderPanel();return;}
  if(S.apps[key])S.mode='detail';
  else if(S.locks.has(key))S.mode='other';
  else{S.mode='form';S.form=blankForm(key);resetCatUI();}
  renderCal();renderPanel();
}
function priceHtml(){
  const f=S.form;const p=calcPrice(f);
  let h='<div class="top"><b>세미나 예상 금액</b><span class="basis">'+esc(p.basis)+'</span></div>';
  if(p.excluded)return h+'<span style="font-size:14px">'+esc(p.msg)+'</span><span class="fine">금액은 운영팀과 별도 협의합니다.</span>';
  h+=p.ok?'<div class="top"><span class="basis" style="font-size:13px">예상 금액</span><span class="amt">'+won(p.v)+'</span></div>':'<span style="font-size:14px">'+esc(p.msg)+'</span>';
  if(f.mode==='녹화'||f.mode==='녹화송출')h+='<span class="basis">녹화 · 녹화송출 단가는 확정 전이라 생방송 단가로 임시 계산했습니다.</span>';
  if(f.surveyOn)h+='<span class="basis">+ 심층 피드백('+esc(f.survey||'유형 미선택')+') 비용 [별도 견적]</span>';
  return h+'<span class="fine">모집 인원은 단가표의 다음 구간으로 올림 적용 · 최종 금액은 검토 후 확정</span>';
}
function opt(list,v){return list.map(x=>'<option'+(x===v?' selected':'')+'>'+esc(x)+'</option>').join('');}
function xBtn(){return '<button type="button" class="ic" data-act="closePanel" aria-label="닫기">'+IC.x+'</button>';}
function closePanel(){if(S.memDrawer==='sqp'){S.memDrawer=null;$('drawerHost').innerHTML='';}S.sqp=null;S.sel=null;S.mode=null;S.form=null;S.editing=false;S.err='';S.step=1;S.maxStep=1;S.confirmCancel=false;renderPanel();renderCal();}
function renderPanel(){
  const el=$('panel');if(!el)return;const sc=$('pscrim');
  const on=!!S.sel;el.classList.toggle('on',on);if(sc)sc.classList.toggle('on',on);el.inert=!on;
  if(!on){el.innerHTML='';return;}
  const old=el.querySelector('.db');const k=S.sel+'|'+S.mode+'|'+(S.sqp?'sqp':(S.step||1));const keep=old&&old.dataset.k===k?old.scrollTop:0;
  let h;
  if(S.mode==='form')h=formHtml();
  else if(S.mode==='detail')h=detailShell();
  else h='<div class="dt"><div class="r"><h2>세미나 확정</h2>'+xBtn()+'</div><div class="when">'+esc(slotLabel(S.sel))+'</div></div><div class="db"><div class="center"><strong>다른 소속의 일정입니다</strong><span>상세 내용은 공개되지 않습니다.</span></div></div>';
  el.innerHTML=h;
  const db=el.querySelector('.db');if(db){db.dataset.k=k;db.scrollTop=keep;}
  if(S.mode==='form')syncTbar();
  else if(S.mode==='detail'&&isAdmin()&&$('histBox'))loadHistory();
}
function detailShell(){
  const a=S.apps[S.sel];const tg='<span class="tag2 '+(a.status==='ok'?'ok':a.status==='adj'?'adj':'wt')+'">'+ST[a.status].label+'</span>';
  return '<div class="dt"><div class="r">'+tg+xBtn()+'</div><h2>'+esc(a.title)+'</h2><div class="when">'+esc(dLabel(S.sel.slice(0,10)))+' '+(S.sel.split('_')[1]==='L'?'점심':'저녁')+(timeText(a)?' '+esc(timeText(a)):'')+' · '+(a.slot>5?'관리자 추가 일정':a.slot>3?'외부 플랫폼 단독':'닥터빌')+'</div></div><div class="db">'+detailHtml()+'</div><div class="df"><button type="button" class="go1" data-act="closePanel">확인</button></div>';
}
function weekStrip(){
  const [ds]=S.sel.split('_');const d0=new Date(ds+'T00:00:00');const mon=new Date(d0);mon.setDate(d0.getDate()-((d0.getDay()+6)%7));
  let h='<div class="strip"><button type="button" class="ic" data-sw="-7" aria-label="이전 주">'+IC.l+'</button>';
  for(let i=0;i<5;i++){const x=new Date(mon);x.setDate(mon.getDate()+i);const s2=ymd(x);const ok=(s2>=todayStr||isAdmin())&&['L','D'].some(mm=>firstFree(s2,mm,false)||firstFree(s2,mm,true));
    h+='<button type="button" class="d" data-day="'+s2+'" aria-pressed="'+(s2===ds)+'" aria-label="'+dLabel(s2)+'"'+(ok?'':' disabled')+'>'+DOWK[x.getDay()]+'<i>'+x.getDate()+'</i></button>';}
  return h+'<button type="button" class="ic" data-sw="7" aria-label="다음 주">'+IC.r+'</button></div>';
}
function moveTo(ds,m,ext){
  if(ds<todayStr&&!isAdmin())return false;
  let n=firstFree(ds,m,ext);if(!n){ext=!ext;n=firstFree(ds,m,ext);}
  if(!n){m=m==='L'?'D':'L';ext=false;n=firstFree(ds,m,false)||firstFree(ds,m,true);}
  if(!n)return false;
  const om=S.sel.split('_')[1],os=S.form.startTime;S.sel=ds+'_'+m+'_'+n;
  if(om!==m&&(!tm(os)||tm(os)===START_T[om]))S.form.startTime=START_T[m];
  S.form.platformId=n>=4?((S.slotPf||{})[n]||null):null;
  const d=new Date(ds+'T00:00:00');S.y=d.getFullYear();S.m=d.getMonth();renderCal();return true;
}
function chips(name,list,v,cls,dis){return '<div class="ch '+(cls||'')+'" role="group">'+list.map(x=>{const [val,lab,sub]=Array.isArray(x)?x:[x,x];return '<button type="button" data-pick="'+name+':'+esc(val)+'" aria-pressed="'+(String(val)===String(v))+'"'+(dis&&dis(val)?' disabled':'')+'>'+lab+(sub?'<span>'+sub+'</span>':'')+'</button>';}).join('')+'</div>';}
function fl(label,body,req,hint,forId){return '<div class="f">'+(forId?'<label class="l" for="'+forId+'">':'<span class="l">')+label+(req?' <em>*</em>':'')+(forId?'</label>':'</span>')+body+(hint||'')+'</div>';}
function tin(field,id,ph){return '<input id="'+id+'" data-f="'+field+'" data-tm="1" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="'+esc(ph)+'" value="'+esc(S.form[field]||'')+'">';}
function roomHint(f){const st=toMin(tm(f.startTime));return st!=null&&st>=180?'대관 시작은 행사 시작 3시간 전인 '+toHM(st-180)+' 이전으로 입력해 주세요.':'대관 시작은 행사 시작 3시간 전 이전으로 입력해 주세요.';}
function whenText(){const f=S.form;const [ds,m]=S.sel.split('_');const st=tm(f.startTime),en=tm(f.endTime);return dLabel(ds)+' '+(m==='L'?'점심':'저녁')+(st?' '+st+(en?'~'+en:''):'');}
function stepsBar(){return '<div class="stp">'+['일정','강의 정보','심층 피드백'].map((x,i)=>{const n=i+1;const can=S.editing||n<=(S.maxStep||1);return '<button type="button" data-step="'+n+'" class="'+(n<=S.step?'p':'')+'"'+(n===S.step?' aria-current="step"':'')+(can?'':' disabled')+'>'+x+'</button>';}).join('')+'</div>';}
/* ---------- 시간 드래그 선택 (관리자) ---------- */
const TB_WIN={L:[600,900],D:[1020,1320]};
const toMin=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?Number(m[1])*60+Number(m[2]):null;};
const toHM=m=>pad(Math.floor(m/60))+':'+pad(m%60);
function tbWin(f,meal){let [a,b]=TB_WIN[meal]||[540,1320];const s=toMin(f.startTime),e=toMin(f.endTime);if(s!=null&&s<a)a=Math.floor(s/60)*60;if(e!=null&&e>b)b=Math.ceil(e/60)*60;return[a,b];}
function tbarHtml(f,meal){
  const [a,b]=tbWin(f,meal);let ticks='';
  for(let m=a;m<=b;m+=60)ticks+='<span style="left:'+((m-a)/(b-a)*100)+'%">'+(m/60)+'시</span>';
  return '<div class="tbar" id="tbar" data-a="'+a+'" data-b="'+b+'"><div class="tb-head"><span>시간 드래그 선택</span><b id="tb-lab"></b></div>'
   +'<div class="tb-track" id="tb-track"><div class="tb-sel" id="tb-sel"></div>'
   +'<button type="button" class="tb-h" id="tb-hs" data-h="s" role="slider" aria-label="시작 시간"></button><button type="button" class="tb-h" id="tb-he" data-h="e" role="slider" aria-label="종료 시간"></button></div>'
   +'<div class="tb-ticks">'+ticks+'</div><span class="tb-hint">막대를 끌어 시간대를 고르거나 양 끝 손잡이를 움직이세요 (5분 단위, 방향키로 미세 조정)</span></div>';
}
function syncTbar(){
  const tb=$('tbar');if(!tb||!S.form)return;const a=Number(tb.dataset.a),b=Number(tb.dataset.b);
  const s=toMin(S.form.startTime),e=toMin(S.form.endTime);const pct=m=>Math.max(0,Math.min(100,(m-a)/(b-a)*100));
  const sel=$('tb-sel'),hs=$('tb-hs'),he=$('tb-he');
  if(s==null||e==null){sel.style.display='none';hs.style.display='none';he.style.display='none';$('tb-lab').textContent='미선택';return;}
  sel.style.display=hs.style.display=he.style.display='';
  sel.style.left=pct(s)+'%';sel.style.width=Math.max(0,pct(e)-pct(s))+'%';hs.style.left=pct(s)+'%';he.style.left=pct(e)+'%';
  hs.setAttribute('aria-valuetext',S.form.startTime);he.setAttribute('aria-valuetext',S.form.endTime);
  $('tb-lab').textContent=S.form.startTime+' ~ '+S.form.endTime+' ('+(e-s)+'분)';
}
function setTimes(s,e){
  S.form.startTime=toHM(s);S.form.endTime=toHM(e);
  if($('f-st'))$('f-st').value=S.form.startTime;if($('f-et'))$('f-et').value=S.form.endTime;syncTbar();
}
let TB=null;
function tbMinAt(x){const tr=$('tb-track'),tb=$('tbar');const r=tr.getBoundingClientRect();const a=Number(tb.dataset.a),b=Number(tb.dataset.b);
  const m=a+Math.max(0,Math.min(1,(x-r.left)/r.width))*(b-a);return Math.round(m/5)*5;}
document.addEventListener('pointerdown',(e)=>{
  const tr=e.target.closest&&e.target.closest('#tb-track');if(!tr||!S.form)return;e.preventDefault();
  const h=e.target.closest('.tb-h');const m=tbMinAt(e.clientX);
  TB={mode:h?h.dataset.h:'new',anchor:m,id:e.pointerId};try{tr.setPointerCapture(e.pointerId);}catch(x){}
  if(!h)setTimes(m,m+5);
});
document.addEventListener('pointermove',(e)=>{
  if(!TB||!$('tb-track'))return;const m=tbMinAt(e.clientX);let s=toMin(S.form.startTime),en=toMin(S.form.endTime);
  if(TB.mode==='s')s=Math.min(m,en-5);else if(TB.mode==='e')en=Math.max(m,s+5);else{s=Math.min(TB.anchor,m);en=Math.max(TB.anchor,m);if(en-s<5)en=s+5;}
  setTimes(s,en);
});
document.addEventListener('pointerup',()=>{if(TB){TB=null;if($('price'))$('price').innerHTML=priceHtml();}});
document.addEventListener('keydown',(e)=>{
  const h=e.target.closest&&e.target.closest('.tb-h');if(!h||!S.form)return;
  const d={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5}[e.key];if(!d)return;e.preventDefault();
  const st=e.shiftKey?d*6:d;let s=toMin(S.form.startTime),en=toMin(S.form.endTime);if(s==null||en==null)return;
  if(h.dataset.h==='s')s=Math.max(0,Math.min(s+st,en-5));else en=Math.min(1435,Math.max(en+st,s+5));setTimes(s,en);
});

/* ---------- 연자 자동 구분: '노경철 교수(강동경희대병원)' ---------- */
function splitPeople(str){
  const out=[];let cur='',depth=0;
  for(const ch of String(str||'')){
    if('(（['.includes(ch))depth++;else if(')）]'.includes(ch))depth=Math.max(0,depth-1);
    if(depth===0&&(ch===','||ch==='，'||ch===';'||ch==='\n'||ch==='/')){if(cur.trim())out.push(cur.trim());cur='';}else cur+=ch;
  }
  if(cur.trim())out.push(cur.trim());return out;
}
function parsePerson(t){const m=/^\s*(.+?)\s*[(（\[]\s*(.*?)\s*[)）\]]\s*$/.exec(t||'');return m?{spk:m[1].trim(),aff:m[2].trim()}:{spk:String(t||'').trim(),aff:''};}
function autoSplitSpeaker(i,val){
  const items=splitPeople(val);if(!items.length)return false;
  const hasParen=/[(（\[]/.test(val);if(items.length===1&&!hasParen)return false;
  const sp=S.form.speakers;let over=0;
  items.forEach((it,k)=>{const p=parsePerson(it);const j=i+k;
    if(j>=MAX_SPK){over++;return;}
    if(!sp[j])sp[j]={spk:'',aff:'',topic:''};sp[j].spk=p.spk;if(p.aff)sp[j].aff=p.aff;});
  renderPanel();
  if(over)toast('연자는 최대 '+MAX_SPK+'명까지 입력할 수 있어 '+over+'명은 제외했습니다.');
  else if(items.length>1)toast(items.length+'명의 연자를 나눠 입력했습니다.');
  return true;
}
function chairOptLabel(s,i){return (i+1)+'번 연자 겸임'+(s.spk.trim()?' · '+s.spk.trim():'');}
function resetCatUI(){S.cat={q:'',kind:'질환',mode:'search'};}
async function loadCats(){
  S.catsLoaded=true;
  const r=await sb.from('categories').select('name,kind').limit(5000);
  if(!r.error){S.customCats=r.data;if($('catPicker'))renderCatPicker();}
}
function catMatches(q,kind){
  q=q.trim().toLowerCase().replace(/\s+/g,'');
  const all=CAT_PRESET[kind].map(n=>({n,src:kind})).concat((S.customCats||[]).filter(c=>c.kind===kind&&!CAT_PRESET[kind].includes(c.name)).map(c=>({n:c.name,src:'직접입력 등록'})));
  if(!q)return all.slice(0,12);
  return all.filter(o=>o.n.toLowerCase().replace(/\s+/g,'').includes(q)).slice(0,12);
}
function renderCatResults(){
  const el=$('catResults');if(!el)return;const c=S.cat;
  const r=catMatches(c.q,c.kind);
  el.innerHTML=(r.length?r.map(o=>'<button type="button" data-cat="'+esc(o.n)+'"><span>'+esc(o.n)+'</span><span class="src">'+esc(o.src)+'</span></button>').join(''):'<div class="none">검색 결과가 없습니다.</div>')
   +'<button type="button" data-act="catCustom"><span>찾는 '+(c.kind==='질환'?'질환':'진료과')+'이 없나요? <b>직접 입력</b></span><span class="src">'+esc(c.q.trim())+'</span></button>';
}
function renderCatPicker(){
  const el=$('catPicker');if(!el||!S.form)return;if(!S.cat)resetCatUI();const c=S.cat,f=S.form;
  const ck=f.cat?(catKind(f.cat)||f.catNewKind||''):'';
  if(f.cat){el.innerHTML='<div class="cochip"><span>'+(ck?'<span class="catkind">'+esc(ck)+'</span> ':'')+'<b>'+esc(f.cat)+'</b></span><button type="button" class="btn sm" data-act="catChange">변경</button></div>';return;}
  const pills='<div class="pills" role="group" aria-label="카테고리 기준">'+CAT_KINDS.map(k=>'<button type="button" data-catkind="'+k+'" aria-pressed="'+(c.kind===k)+'">'+(k==='질환'?'질환별':'진료과')+'</button>').join('')+'</div>';
  if(c.mode==='custom'){
    el.innerHTML=pills+'<input id="cat-custom" aria-label="카테고리 직접 입력" placeholder="'+(c.kind==='질환'?'질환명':'진료과명')+'을 입력하세요" value="'+esc(c.q)+'" class="pickin">'
     +'<div style="display:flex;gap:8px"><button type="button" class="btn primary sm" data-act="catCustomOk">이 이름으로 사용</button><button type="button" class="btn sm" data-act="catSearch">목록에서 검색</button></div>'
     +'<span style="font-size:12px;color:var(--ink-3)">직접 입력한 카테고리는 저장 후 다른 신청자의 검색 목록에도 추가됩니다.</span>';
    return;
  }
  el.innerHTML=pills+'<input id="cat-q" type="search" aria-label="카테고리 검색" placeholder="'+(c.kind==='질환'?'질환명 검색 (예: 고혈압, 당뇨)':'진료과 검색 (예: 내과, 정형외과)')+'" value="'+esc(c.q)+'" autocomplete="off" class="pickin"><div class="coresults" id="catResults"></div>';
  renderCatResults();
}
async function saveCustomCat(name,kind){
  if(!name||catKind(name))return;
  (S.customCats=S.customCats||[]).push({name,kind});
  await sb.from('categories').insert({name,kind,added_by:S.me.id});
}
function itemsHtml(f){let h='';
  h+='<div class="box"><span class="lbl">추가 품목 <span class="opt">선택</span></span>';
  f.items.forEach((it,i)=>{
    h+='<div class="sprow"><span class="no">'+(i+1)+'</span><div class="fld" style="flex:1 1 0"><label for="it-'+i+'" class="sr">품목 '+(i+1)+'</label><input id="it-'+i+'" data-it="'+i+'" placeholder="제품명 / 성분명" value="'+esc(it)+'"></div>'
     +(i>0?'<button type="button" class="iconbtn sp" style="width:40px;height:40px" data-act="rmItem" data-i="'+i+'" aria-label="'+(i+1)+'번 품목 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>':'<span class="sp"></span>')+'</div>';
  });
  if(f.items.length<MAX_ITEMS)h+='<button type="button" class="btn dashed" data-act="addItem">+ 품목 추가</button>';
  h+='</div>';
  return h;}
function speakersHtml(f){let h='';
  const sym=isSympo(f),minSp=sym?2:1;
  h+='<div class="box"><span class="lbl">'+(sym?'연자 · 소속 · 주제 <span class="opt">선택</span>':'연자 · 소속 <span class="opt">선택</span>')+'</span>';
  f.speakers.forEach((s,i)=>{
    h+='<div class="spgrp"><div class="sprow"><span class="no">'+(i+1)+'</span>'
     +'<div class="fld"><label for="sp-'+i+'">연자'+(sym&&f.chair.mode==='spk'&&f.chair.idx===i?' <span class="chairtag">좌장 겸임</span>':'')+'</label><input id="sp-'+i+'" data-sp="'+i+'" data-spf="spk" placeholder="성명" value="'+esc(s.spk)+'"></div>'
     +'<div class="fld"><label for="sa-'+i+'">소속</label><input id="sa-'+i+'" data-sp="'+i+'" data-spf="aff" placeholder="병원 · 진료과" value="'+esc(s.aff)+'"></div>'
     +(i>=minSp?'<button type="button" class="iconbtn sp" style="width:40px;height:40px" data-act="rmSpk" data-i="'+i+'" aria-label="'+(i+1)+'번 연자 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>':'<span class="sp"></span>')
     +'</div>';
    if(sym)h+='<div class="sprow sptopic"><span class="no"></span><div class="fld" style="flex:1 1 0"><label for="st-'+i+'">'+(i+1)+'번 연자 주제</label><input id="st-'+i+'" data-sp="'+i+'" data-spf="topic" placeholder="발표 주제" value="'+esc(s.topic||'')+'"></div><span class="sp"></span></div>';
    h+='</div>';
  });
  h+='<span class="fhint">‘노경철 교수(강동경희대병원)’처럼 연자 칸에 입력하면 소속이 자동으로 나뉩니다. 여러 명은 쉼표로 구분해 한 번에 넣을 수 있습니다.</span>';
  if(f.speakers.length<MAX_SPK)h+='<button type="button" class="btn dashed" data-act="addSpk">+ 연자 추가</button>';
  h+='</div>';
  if(sym){
    h+='<div class="box"><span class="lbl">좌장 <span class="opt">선택</span></span><div class="fld"><label for="f-chair" class="sr">좌장 선택</label><select id="f-chair">'
     +'<option value="none"'+(f.chair.mode==='none'?' selected':'')+'>좌장 없음</option>'
     +f.speakers.map((s,i)=>'<option value="s'+i+'"'+(f.chair.mode==='spk'&&f.chair.idx===i?' selected':'')+'>'+esc(chairOptLabel(s,i))+'</option>').join('')
     +'<option value="sep"'+(f.chair.mode==='sep'?' selected':'')+'>별도 좌장 지정 (연자 외)</option></select></div>';
    if(f.chair.mode==='sep')h+='<div class="sprow"><span class="no">좌</span><div class="fld"><label for="ch-spk">좌장</label><input id="ch-spk" data-ch="spk" placeholder="성명" value="'+esc(f.chair.spk)+'"></div><div class="fld"><label for="ch-aff">소속</label><input id="ch-aff" data-ch="aff" placeholder="병원 · 진료과" value="'+esc(f.chair.aff)+'"></div><span class="sp"></span></div>';
    h+='</div>';
  }
  return h;}
function formHtml(){
  const f=S.form;const [ds,m,ns]=S.sel.split('_');const n=Number(ns);const live=f.type==='라이브세미나',sym=f.type==='웹심포지움';
  ensureSurveyQ(f);S.step=S.step||1;
  const ttl=S.editing?'신청 내용 수정':(isAdmin()?'일정 직접 등록':'세미나 신청');
  let h='<form id="appForm" class="drf" novalidate><div class="dt"><div class="r"><h2>'+ttl+'</h2>'+xBtn()+'</div><div class="when" id="f-when">'+esc(whenText())+'</div>'
   +(!S.editing&&S.step===1?weekStrip():'')+stepsBar()+'</div><div class="db">';
  if(S.step===1){
    if(!S.editing){
      const lab=mm=>{const k=leftDv(ds,mm);return k?'닥터빌 '+k+'자리':'닥터빌 마감';};
      h+=fl('시간대',chips('mv',[['L','점심',lab('L')],['D','저녁',lab('D')]],m,'c2',v=>v!==m&&!firstFree(ds,v,false)&&!firstFree(ds,v,true)));
      h+=fl('송출 플랫폼',chips('pfm',[['dv','<i class="lg" aria-hidden="true"></i>닥터빌'],['ext',IC.ex+'외부 플랫폼 단독']],n>3?'ext':'dv','c2 pf',v=>(v==='ext')!==(n>3)&&!firstFree(ds,m,v==='ext')));
    }
    if(n>=4){const pf=pfFor(n,{platformId:f.platformId});
      h+='<div class="note info">외부 플랫폼 단독 송출 · '+esc(pf?pf.name:'플랫폼 미지정(관리자 지정 예정)')+'</div>';
      if(isAdmin())h+=fl('송출 플랫폼 지정','<select id="f-pf"><option value="">미지정</option>'+S.platforms.filter(p=>!p.is_doctorville).map(p=>'<option value="'+p.id+'"'+(p.id===f.platformId?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>','','','f-pf');}
    h+=fl('유형',chips('type',TYPES,f.type,'c2'),1);
    h+=fl('송출 형태',chips('mode',MODES,f.mode,'c4'));
    h+='<div class="two">'+fl('시작 시간',tin('startTime','f-st','예) '+START_T[m]),1,'','f-st')+fl('종료 시간',tin('endTime','f-et','예) '+(m==='L'?'14:00':'20:00')),1,'','f-et')+'</div><small class="hint">24시 기준으로 입력해 주세요. 예) 13:00, 18:30</small>';
    if(isAdmin())h+=tbarHtml(f,m);
    if(live){h+='<label class="sw"><div><b>현장 지원이 필요합니다</b><span>선택하지 않으면 zoom으로 진행합니다</span></div><input type="checkbox" id="f-onsite"'+(f.onsite?' checked':'')+'></label>';
      if(f.onsite)h+=fl('현장 지원 사유','<textarea id="f-onr" data-f="onsiteReason" placeholder="예) 연자 요청으로 병원 강당에서 진행">'+esc(f.onsiteReason)+'</textarea>',1,'','f-onr');}
    if(sym||(live&&f.onsite)){
      h+=fl('행사 장소','<input id="f-venue" data-f="venue" placeholder="예) 본관 8층 컨퍼런스 2" value="'+esc(f.venue==='zoom'?'':f.venue)+'">',sym,'','f-venue')
       +fl('대관 시간','<div class="two">'+tin('rentalStart','f-rs','대관 시작 예) '+(m==='L'?'10:00':'15:30'))+tin('rentalEnd','f-re','대관 종료 예) '+(m==='L'?'15:00':'21:00'))+'</div>',sym,'<small class="hint" id="rh">'+esc(roomHint(f))+'</small>');}
  }else if(S.step===2){
    if(canNonAcad())h+=fl('학술 구분',chips('acad',['학술','비학술'],f.acad,'c2'),1,f.acad==='비학술'?'<small class="hint">비학술 행사는 예상 금액이 산정되지 않습니다.</small>':'');
    h+=fl('연제','<input id="f-topic" data-f="topic" placeholder="강의 제목" value="'+esc(f.topic)+'">',1,'','f-topic');
    h+=fl('행사명','<input id="f-title" data-f="title" placeholder="'+(sym?'심포지엄 이름':'비워 두면 연제로 저장됩니다')+'" value="'+esc(f.title)+'">',sym,'','f-title');
    if(isAdmin())h+=fl('회사','<input id="f-co" data-f="company" value="'+esc(f.company)+'"'+(!S.editing?' placeholder="신청 회사명" list="co-list"':' readonly')+'><datalist id="co-list">'+PHARMA.concat(S.customCos||[]).map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist>',1,'','f-co');
    h+=fl('품목','<input id="f-lead" data-f="leadItem" placeholder="대표 품목" value="'+esc(f.leadItem)+'">',1,'','f-lead');
    h+=itemsHtml(f);
    h+=fl('질환 카테고리',chips('cat',DV_CATS,f.cat,'c3 cat'),1,f.cat&&!DV_CATS.includes(f.cat)?'<small class="hint bad">기존 입력값 ‘'+esc(f.cat)+'’ — 목록에서 다시 골라 주세요.</small>':'');
    h+=speakersHtml(f);
    h+='<div class="two">'+fl('모집 인원','<input id="f-rec" data-f="recruit" type="number" inputmode="numeric" min="0" step="100" placeholder="예) 7000" value="'+esc(f.recruit)+'">',1,'','f-rec')+fl('담당 PM','<input id="f-pm" data-f="pm" placeholder="이름 / 연락처" value="'+esc(f.pm)+'">',1,'','f-pm')+'</div>';
  }else{
    const nq=SURVEY_Q[f.survey]||0;
    h+=fl('심층 피드백 유형',chips('survey',SURVEYS.map(k=>[k,k,SURVEY_Q[k]?'주관식 '+SURVEY_Q[k]+'개':'객관식만']),f.survey,'c4')+chips('survey',[['','신청 안 함']],f.survey,'c1'),0,'<small class="hint">참여하신 선생님께 강의 후 의견을 받습니다.</small>');
    if(f.survey&&nq){const sel=f.surveyQ.slice(0,nq);
      h+=fl('주관식 문항 '+sel.length+'/'+nq,sel.map((x,i)=>'<div class="pkd"><i>'+(i+1)+'</i><span>'+esc(x.q)+(x.src==='custom'?' <em class="src">직접 입력</em>':'')+'</span><button type="button" data-sqdel="'+i+'" aria-label="'+(i+1)+'번 문항 빼기">빼기</button></div>').join('')+'<button type="button" class="pkb" data-act="sqOpen">'+(sel.length?'문항 다시 고르기':'문항은행에서 고르기')+'</button>',1);}
    h+='<label class="sw"><div><b>재송출에 동의합니다</b><span>행사 후 다시보기 편성에 활용합니다</span></div><input type="checkbox" id="f-rebro"'+(f.rebroadcast?' checked':'')+'></label>';
    const room=sym||(live&&f.onsite);
    const sum=[['일정',whenText()],['송출',(n>3?'외부 플랫폼 단독':'닥터빌')+', '+f.mode],['유형',f.type||'-'],['장소',room?((f.venue&&f.venue!=='zoom'?f.venue:'-')+(tm(f.rentalStart)?' (대관 '+tm(f.rentalStart)+'~'+(tm(f.rentalEnd)||'')+')':'')):'zoom'],['연제',f.topic||'-'],['품목',f.leadItem||'-'],['카테고리',f.cat||'-'],['모집 인원',f.recruit?fmtN(f.recruit)+'명':'-'],['담당 PM',f.pm||'-'],['심층 피드백',f.survey?(f.survey+(nq?', 주관식 '+surveyQOut(f).length+'개':'')):'신청 안 함']];
    h+=fl('신청 내용 확인','<dl class="sumy">'+sum.map(r=>'<dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd>').join('')+'</dl>');
    h+='<div class="price" id="price">'+priceHtml()+'</div>';
  }
  h+='</div><div class="df">'+(S.err?'<div class="err" role="alert">'+esc(S.err)+'</div>':'')
   +(S.step<3?'<button type="button" class="go1" data-act="fnext">다음</button>':'<button type="submit" class="go1" id="f-submit"'+(S.busy?' disabled':'')+'>'+(S.editing?'수정 내용 저장':(isAdmin()?'이 슬롯에 등록하기':'신청하기'))+'</button>')
   +(S.step>1?'<button type="button" class="go2" data-step="'+(S.step-1)+'">이전</button>':(S.editing?'<button type="button" class="go2" data-act="cancelEdit">수정 취소</button>':'<button type="button" class="go2" data-act="closePanel">취소</button>'))
   +(!isAdmin()&&S.step===3&&!S.editing?'<p class="fine">신청 후 닥터빌 운영팀 검토를 거쳐 확정됩니다. 진행 상황이 바뀌면 알림으로 안내드립니다.</p>':'')
   +'</div></form>';
  return h;
}
function stepCheck(st){
  const f=S.form,e=v=>!String(v==null?'':v).trim();const live=f.type==='라이브세미나',sym=f.type==='웹심포지움';
  if(st===1){
    if(!f.type)return['유형을 골라 주세요.'];
    for(const [k,l,id] of [['startTime','시작 시간','f-st'],['endTime','종료 시간','f-et']]){if(e(f[k]))return[l+'을 입력해 주세요.',id];const v=tm(f[k]);if(!v)return[l+'을 24시 기준으로 입력해 주세요. 예) 18:30',id];f[k]=v;}
    if(f.endTime<=f.startTime)return['종료 시간을 시작 시간보다 늦게 입력해 주세요.','f-et'];
    if(live&&f.onsite&&e(f.onsiteReason))return['현장 지원 사유를 입력해 주세요.','f-onr'];
    if(sym||(live&&f.onsite)){
      if(sym&&e(f.venue==='zoom'?'':f.venue))return['행사 장소를 입력해 주세요.','f-venue'];
      for(const [k,l,id] of [['rentalStart','대관 시작 시간','f-rs'],['rentalEnd','대관 종료 시간','f-re']]){if(e(f[k])){if(sym)return[l+'을 입력해 주세요.',id];continue;}const v=tm(f[k]);if(!v)return[l+'을 24시 기준으로 입력해 주세요. 예) 15:30',id];f[k]=v;}
      if(f.rentalStart&&toMin(f.rentalStart)>toMin(f.startTime)-180)return['대관 시작은 행사 시작 3시간 전('+toHM(Math.max(0,toMin(f.startTime)-180))+') 이전이어야 합니다.','f-rs'];
      if(f.rentalStart&&f.rentalEnd&&f.rentalEnd<=f.rentalStart)return['대관 종료 시간은 대관 시작보다 늦어야 합니다.','f-re'];
    }
  }else if(st===2){
    if(e(f.topic))return['연제를 입력해 주세요.','f-topic'];
    if(sym&&e(f.title))return['웹심포지움은 행사명을 입력해 주세요.','f-title'];
    if(isAdmin()&&e(f.company))return['신청 회사를 입력해 주세요.','f-co'];
    if(e(f.leadItem))return['품목을 입력해 주세요.','f-lead'];
    if(!DV_CATS.includes(f.cat))return['질환 카테고리를 골라 주세요.'];
    if(!(Number(f.recruit)>0))return['모집 인원을 입력해 주세요.','f-rec'];
    if(e(f.pm))return['담당 PM을 입력해 주세요.','f-pm'];
  }else{
    const nq=SURVEY_Q[f.survey]||0;if(f.survey&&nq&&surveyQOut(f).length<nq)return[f.survey+'은(는) 주관식 문항 '+nq+'개를 골라야 합니다. ‘문항은행에서 고르기’를 눌러 주세요.'];
  }
  return null;
}
function showBad(b){S.err=b[0];renderPanel();const el=b[1]&&$(b[1]);if(el){el.classList.add('bad-in');el.focus();}}
function fNext(){const b=stepCheck(S.step);if(b){showBad(b);return;}S.err='';S.step++;S.maxStep=Math.max(S.maxStep||1,S.step);renderPanel();const c=document.querySelector('.stp [aria-current]');c&&c.focus({preventScroll:true});}
function detailHtml(){
  if(isVendor())return vendorDetailHtml();
  const a=S.apps[S.sel];const st=ST[a.status];
  const p=a.acad==='비학술'?'산정 제외':(a.priceList!=null?won(a.priceList):'별도 협의');
  const cur=STATUS_ORDER.indexOf(a.status);
  let h='<div class="pb"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="meta">'+esc(a.acad)+' · '+esc(a.type)+' · '+esc(a.mode)+'</span>'+(a.adminRegistered?'<span class="tag adm">관리자 등록</span>':'')+'</div>';
  {const ord=STATUS_ORDER.filter(k=>k!=='adj'||a.status==='adj');const ci=ord.indexOf(a.status);h+='<div class="prog">'+ord.map((k,i)=>'<span class="'+(i<=ci?'p':'')+(i===ci?' c':'')+'">'+ST[k].label+'</span>').join('')+'</div>';}
  if(a.adjustNote)h+='<div class="note adj">'+esc(a.adjustNote)+'</div>';
  const sp=speakersText(a,'\n')||'-';
  const pf=pfFor(a.slot,a);
  const rows=[['송출 플랫폼',pf?pf.name:'외부 플랫폼(미지정)'],['진행 시간',timeText(a)||'-'],['행사 장소',venueText(a)||'-']].concat(a.onsite?[['현장 지원',a.onsiteReason||'필요']]:[]).concat([['재송출 동의',a.rebroadcast?'동의':'미동의'],['웨비나 진행',a.progress],['설문 진행',surveyStText(a)],['학술 구분',a.acad],['회사',a.company],['신청자',a.applicant||'-'],['카테고리',catLabel(a.cat)||'-'],['리드 품목',a.leadItem||'-'],['품목',a.item||'-'],['행사명',a.title],['연제',a.topic||'-'],[isSympo(a)?'좌장 · 연자 · 주제':'연자 · 소속',sp],['모집 인원',a.recruit?fmtN(a.recruit)+'명':'-'],['심층 피드백',a.surveyOn?'신청 · '+a.survey:'미신청']]).concat(a.surveyQ&&a.surveyQ.length?[['설문 문항',a.surveyQ.map((q,i)=>(i+1)+'. '+sqText(q)+(q.src==='custom'?' (직접 입력)':'')).join('\n')],['문항 확정',sqStateText(a)]]:[]).concat([['담당PM',a.pm||'-']]);
  if(isAdmin())rows.push(['진행업체',vendorName(a.vendorId)||'미배정']);
  h+='<dl class="kv">'+rows.map(r=>'<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl>';
  h+='<div class="note info" style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span>예상 금액</span><b style="font-size:18px;font-variant-numeric:tabular-nums">'+p+'</b></div>';
  const mineOwn=!isAdmin()&&!a.adminRegistered&&(a.status==='req'||a.status==='adj');
  if(mineOwn||isAdmin()){
    if(S.confirmCancel)h+='<div class="note adj">'+(isAdmin()?'이 일정을 삭제할까요? 신청자에게 알림이 갑니다.':'이 신청을 취소할까요? 슬롯이 다시 빈자리가 됩니다.')+'</div><div style="display:flex;gap:8px"><button type="button" class="btn danger" style="flex:1" data-act="doCancel">'+(isAdmin()?'삭제 확정':'신청 취소 확정')+'</button><button type="button" class="btn" style="flex:1" data-act="noCancel">돌아가기</button></div>';
    else h+='<div style="display:flex;gap:8px"><button type="button" class="btn" style="flex:1" data-act="edit">내용 수정</button><button type="button" class="btn danger" style="flex:1" data-act="askCancel">'+(isAdmin()?'일정 삭제':'신청 취소')+'</button></div>';
  }else if(a.adminRegistered)h+='<div class="note info">닥터빌 관리자가 등록한 일정입니다. 변경은 담당 운영자에게 문의해 주세요.</div>';
  else if(!isAdmin())h+='<div class="note info">검토 중이거나 확정된 신청은 운영팀에 문의해 변경해 주세요.</div>';
  if(!isAdmin()){
    h+='<div class="adminbox"><span class="lbl">웨비나 진행 상태</span><div style="display:flex;gap:8px;align-items:flex-end"><div class="fld" style="flex:1"><label for="pg-sel" class="sr">웨비나 진행 상태</label><select id="pg-sel">'+opt(PROGRESS,a.progress)+'</select></div><button type="button" class="btn" data-act="saveProg">변경</button></div>'
     +'<span style="font-size:12px;color:var(--ink-3)">진행 상태를 바꾸면 닥터빌 운영팀에 알림이 갑니다. 설문 진행 상태는 운영팀이 관리합니다.</span></div>';
  }
  if(isAdmin()){
    h+='<div class="adminbox"><span class="lbl">운영 관리</span>'
     +'<div class="row2"><div class="fld"><label for="adm-st">신청 상태</label><select id="adm-st">'+STATUS_ORDER.map(k=>'<option value="'+k+'"'+(k===a.status?' selected':'')+'>'+ST[k].label+'</option>').join('')+'</select></div>'
     +'<div class="fld"><label for="adm-pg">웨비나 진행</label><select id="adm-pg">'+opt(PROGRESS,a.progress)+'</select></div></div>'
     +'<div class="row2"><div class="fld"><label for="adm-ss">설문 진행</label><select id="adm-ss"><option value="">'+(a.surveyOn?'준비 전':'해당 없음')+'</option>'+opt(SURVEY_ST,a.surveyStatus)+'</select></div>'
     +'<div class="fld"><label for="adm-vendor">진행업체</label>'+vendorSelect('adm-vendor',a.vendorId)+'</div></div>'
     +(a.slot>=4?'<div class="fld"><label for="adm-pf">송출 플랫폼</label><select id="adm-pf"><option value="">미지정</option>'+S.platforms.filter(p=>!p.is_doctorville).map(p=>'<option value="'+p.id+'"'+(p.id===a.platformId?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></div>':'')
     +'<div class="row2">'+admField('ad-','cid','CID','',a.adm.cid)+admField('ad-','manager','행사 담당자','이름 / 연락처',a.adm.manager)+'</div>'
     +'<div class="fld"><label for="adm-note">조정 · 안내 메모</label><textarea id="adm-note" placeholder="조정 사유나 안내 내용 (신청자 화면에 표시)">'+esc(a.adjustNote||'')+'</textarea></div>'
     +'<span style="font-size:12px;color:var(--ink-3)">신청 상태 · 웨비나 진행 · 설문 진행이 바뀌면 신청자에게, 진행업체를 배정하면 해당 업체 계정에 알림이 갑니다. 진행업체 등록은 ‘진행업체’ 메뉴.</span></div>';
    h+='<div class="adminbox"><span class="lbl">운영 결과</span>'
     +'<div class="row2">'+admField('ad-','channel','채널','예) 줌 / 유튜브',a.adm.channel)+'<div class="fld"><span class="lbl">장소(신청서)</span><div class="venuefix">'+esc(venueText(a)||a.adm.place||'-')+'</div></div></div>'
     +'<div class="row2">'+admField('ad-','applicants','신청자 수','',a.adm.applicants)+admField('ad-','attendees','참석자 수','',a.adm.attendees)+'</div>'
     +'<div class="row2">'+admField('ad-','surveyParticipants','설문 참여자 수','',a.adm.surveyParticipants)+admField('ad-','questions','질문','예) 12건',a.adm.questions)+'</div>'
     +'<div class="row2">'+admField('ad-','replay','다시보기 여부','',a.adm.replay)+admField('ad-','surveyPaid','심층 피드백 지급 여부','',a.adm.surveyPaid)+'</div>'
     +'<button type="button" class="btn primary" data-act="admSave">운영 관리 · 결과 저장</button></div>';
    const bp=basePrice(a),fp=finalPrice(a);
    const fin=[['기본 금액',typeof bp==='number'?won(bp):(bp||'')],['심층 피드백 지급',a.adm.surveyPay!==''?won(Number(a.adm.surveyPay)):''],['심층 피드백 청구',a.adm.surveyBill!==''?won(Number(a.adm.surveyBill)):''],['최종 금액',fp!==''?won(fp):'']];
    h+='<div class="adminbox"><span class="lbl">정산</span><dl class="kv">'+fin.map(r=>'<div><dt>'+r[0]+'</dt><dd>'+esc(r[1]||'-')+'</dd></div>').join('')+'</dl>'
     +'<button type="button" class="btn" data-rec="'+S.sel+'">정산 · 전체 기록 입력</button></div>';
    h+='<div class="adminbox"><span class="lbl">수정 이력 <span style="font-weight:400;color:var(--ink-3)">'+esc(slotLabel(a.key))+(a.startTime?' '+esc(a.startTime):'')+' '+esc(a.type)+'</span></span><div id="histBox"><button type="button" class="btn" data-act="histLoad">수정 이력 보기</button></div></div>';
  }
  return h+'</div>';
}
async function submitForm(){
  const f=S.form;const key=S.sel;
  for(const st of [1,2,3]){const b=stepCheck(st);if(b){S.step=st;showBad(b);return;}}
  const live=f.type==='라이브세미나';
  if(!f.topic.trim()){S.err='연제를 입력해 주세요.';renderPanel();$('f-topic')&&$('f-topic').focus();return;}
  if(!live&&!f.title.trim()){S.err='웹심포지움은 행사명을 입력해 주세요.';renderPanel();$('f-title')&&$('f-title').focus();return;}
  if(live&&f.onsite&&!f.onsiteReason.trim()){S.err='현장 지원 사유를 입력해 주세요.';renderPanel();$('f-onr')&&$('f-onr').focus();return;}
  if(live&&!f.onsite)f.venue='zoom';
  if(!live&&(!f.venue.trim()||!f.rentalStart||!f.rentalEnd)){S.err='웹심포지움은 행사 장소와 대관 시작·종료 시간을 입력해 주세요.';renderPanel();(!f.venue.trim()?$('f-venue'):!f.rentalStart?$('f-rs'):$('f-re')).focus();return;}
  if(f.rentalStart&&f.startTime){const lim=toMin(f.startTime)-180;if(toMin(f.rentalStart)>lim){S.err='대관 시작 시간은 행사 시작 3시간 전('+toHM(Math.max(0,lim))+') 이전이어야 합니다.';renderPanel();return;}}
  if(f.rentalStart&&f.rentalEnd&&f.rentalEnd<=f.rentalStart){S.err='대관 종료 시간은 대관 시작보다 늦어야 합니다.';renderPanel();return;}
  if(f.surveyOn&&!f.survey){S.err='심층 피드백 유형을 선택해 주세요.';renderPanel();return;}
  if(f.surveyOn&&(SURVEY_Q[f.survey]||0)&&surveyQOut(f).length<SURVEY_Q[f.survey]){S.err=f.survey+'은(는) 주관식 문항 '+SURVEY_Q[f.survey]+'개를 골라야 합니다. ‘문항은행에서 문항 고르기’를 눌러 주세요.';renderPanel();return;}
  if(isAdmin()&&!f.company.trim()){S.err='신청 회사를 입력해 주세요.';renderPanel();return;}
  if(!f.startTime||!f.endTime){S.err='진행 시간(시작 · 종료)을 입력해 주세요.';renderPanel();return;}
  if(f.endTime<=f.startTime){S.err='종료 시간은 시작 시간보다 늦어야 합니다.';renderPanel();return;}
  if(f.surveyOn&&!f.survey){S.err='심층 피드백 유형(인식형 · 리뷰형 · 분석형 · 적용형)을 선택해 주세요.';renderPanel();return;}
  if(!S.editing&&S.locks.has(key)){S.err='방금 다른 신청이 접수된 슬롯입니다. 다른 빈자리를 선택하세요.';renderPanel();return;}
  S.busy=true;S.err='';renderPanel();
  const row=toRow(f,key);let r;
  if(S.editing){
    const old=S.apps[key];
    if(isAdmin()){row.company=f.company.trim();if(old.slot>=4)row.platform_id=f.platformId||null;}
    r=await sb.from('applications').update(row).eq('id',old.id).select().single();
  }else{
    if(isAdmin()){row.company=f.company.trim();row.user_id=S.me.id;row.status='ok';row.applicant=S.me.name;if(Number(key.split('_')[2])>=4)row.platform_id=f.platformId||null;}
    else{row.company=S.me.company;row.user_id=S.me.id;}
    row.slot_key=key;
    r=await sb.from('applications').insert(row).select().single();
  }
  S.busy=false;
  if(r.error){S.err=errMsg(r.error,'저장하지 못했습니다. 잠시 후 다시 시도하세요.');renderPanel();return;}
  if(f.surveyOn&&(SURVEY_Q[f.survey]||0)){const item=surveyItem(f),co=r.data.company;
    const rows=surveyQOut(f).filter(x=>x.src==='custom'&&!S.bank.some(b=>b.company===co&&b.item===item&&b.survey_type===f.survey&&b.question===x.q)).map(x=>({company:co,item,survey_type:f.survey,question:x.q,created_by:S.me.id,slot_key:r.data.slot_key}));
    if(rows.length){const u=await sb.from('survey_bank').upsert(rows,{onConflict:'company,item,survey_type,question',ignoreDuplicates:true});if(u.error)toast('직접 입력 문항을 문항 목록에 저장하지 못했습니다.');loadBank();}}
  const was=S.editing;S.editing=false;S.mode='detail';S.step=1;S.maxStep=1;
  S.apps[key]=Object.assign(fromRow(r.data),{adm:(S.apps[key]&&S.apps[key].adm)||fromRow(r.data).adm});S.locks.add(key);
  toast(was?'수정 내용을 저장했습니다.':(isAdmin()?'일정을 등록했습니다.':'신청이 접수되었습니다.'));
  renderCal();renderPanel();renderSummary();
}
const AD_FIELDS=['cid','manager','channel','applicants','attendees','surveyParticipants','questions','replay','surveyPaid'];
async function adminSave(){
  const a=S.apps[S.sel];const st=$('adm-st').value,note=$('adm-note').value.trim(),pg=$('adm-pg').value,ss=$('adm-ss').value;
  const vid=$('adm-vendor').value===''?null:Number($('adm-vendor').value);
  const patch={application_id:a.id};let dirty=false;
  for(const id of AD_FIELDS){const v=$('ad-'+id).value.trim();
    if(ADMNUM.has(id)){if(v!==''&&!(Number(v)>=0)){toast('숫자 항목에는 0 이상의 숫자만 입력하세요.');$('ad-'+id).focus();return;}patch[ADMMAP[id]]=v===''?null:Number(v);}
    else patch[ADMMAP[id]]=v;
    if(String(v)!==String(a.adm[id]))dirty=true;}
  if(vid!==a.vendorId){patch.vendor=vid?vendorName(vid):'';dirty=true;}
  if(dirty){
    const r0=await sb.from('application_admin').upsert(patch);
    if(r0.error){toast(errMsg(r0.error,'운영 정보를 저장하지 못했습니다.'));return;}
  }
  const ch=st!==a.status||pg!==a.progress||ss!==a.surveyStatus;
  const pfv=$('adm-pf')?($('adm-pf').value===''?null:Number($('adm-pf').value)):a.platformId;
  if(ch||note!==a.adjustNote||vid!==a.vendorId||pfv!==a.platformId){
    const r=await sb.from('applications').update({status:st,adjust_note:note,progress:pg,survey_status:ss,vendor_id:vid,platform_id:pfv}).eq('id',a.id);
    if(r.error){toast(errMsg(r.error,'저장하지 못했습니다. 다시 시도하세요.'));return;}
  }
  const cx=pg!==a.progress&&(pg==='취소'||a.progress==='취소');if(cx)closePanel();
  toast(cx?(pg==='취소'?'취소 처리했습니다. 달력에서 빠지고 전체 신청 현황에서 관리합니다.':'취소를 되돌려 원래 자리에 다시 표시합니다.'):(ch?'저장했습니다. 신청자에게 알림이 갑니다.':'저장했습니다.'));scheduleRefresh();
}
const FIELD_LABEL={status:'신청 상태',acad:'학술 구분',type:'유형',mode:'송출형태',category:'카테고리',lead_item:'리드 품목',item:'품목',title:'행사명',topic:'연제',speakers:'연자·좌장',recruit:'모집 인원',survey_on:'심층 피드백',survey:'설문 유형',survey_questions:'설문 문항',survey_q_confirmed:'설문 문항 확정',pm:'담당PM',adjust_note:'조정 메모',company:'회사',start_time:'시작 시간',end_time:'종료 시간',progress:'웨비나 진행',survey_status:'설문 진행',vendor_id:'진행업체',venue:'행사 장소',rental_start:'대관 시작',rental_end:'대관 종료',onsite_support:'현장 지원',onsite_reason:'현장 지원 사유',rebroadcast_ok:'재송출 동의',platform_id:'송출 플랫폼',price_list:'예상 금액',
  cid:'CID',manager:'행사 담당자',channel:'채널',place:'장소(관리자)',applicants:'신청자 수',attendees:'참석자 수',survey_participants:'설문 참여자 수',privacy:'개인정보동의',questions:'질문',replay:'다시보기',survey_paid:'심층 피드백 지급 여부',base_price:'기본 금액',survey_pay:'심층 피드백 지급',survey_bill:'심층 피드백 청구',final_price:'최종 금액',time_text:'시간(관리자)',survey_dist:'설문 배포',vendor:'업체',pm_internal:'PM(내부)'};
const HIST_SKIP=new Set(['survey_q_confirmed_at','survey_q_confirmed_by','slot_key','user_id','applicant','admin_registered','event_date','meal','slot','created_at','id','application_id']);
function histVal(k,v){if(v==null||v==='')return'(빈칸)';if(k==='status')return ST[v]?ST[v].label:v;if(k==='platform_id'){const p=pfById(v);return p?p.name:String(v);}if(k==='vendor_id')return vendorName(v)||String(v);
  if(k==='speakers'&&Array.isArray(v))return v.map(x=>(x.role==='chair'?'[좌장] ':'')+(x.spk||'')+(x.aff?'('+x.aff+')':'')+(x.topic?' – '+x.topic:'')).join(', ')||'(없음)';
  if(Array.isArray(v))return v.map(x=>typeof x==='object'&&x?(x.q||JSON.stringify(x)):x).join(' / ')||'(없음)';if(typeof v==='boolean')return v?'예':'아니오';const t=typeof v==='object'?JSON.stringify(v):String(v);return t.length>120?t.slice(0,120)+'…':t;}
async function loadHistory(){
  const a=S.apps[S.sel];const box=$('histBox');if(!a||!box)return;box.innerHTML='<span class="fhint">불러오는 중…</span>';
  const r=await sb.from('application_history').select('*').eq('application_id',a.id).order('created_at',{ascending:false}).limit(200);
  if(r.error){box.innerHTML='<span class="fhint">수정 이력을 불러오지 못했습니다.</span>';return;}
  if(!r.data.length){box.innerHTML='<span class="fhint">기록된 수정 이력이 없습니다. (이력 기능 적용 이후 변경분부터 기록됩니다)</span>';return;}
  const rows=[];
  r.data.forEach(x=>{const d=new Date(x.created_at);const ts=pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());const who=x.actor_name||'알 수 없음';
    if(x.action==='insert'){rows.push([ts,who,'신청 접수','','신청']);return;}
    if(x.action==='delete'){rows.push([ts,who,'신청 삭제','','삭제']);return;}
    Object.entries(x.changes||{}).filter(([k])=>!HIST_SKIP.has(k)&&FIELD_LABEL[k]).forEach(([k,[o,n]])=>rows.push([ts,who,FIELD_LABEL[k],histVal(k,o),histVal(k,n)]));});
  box.innerHTML=rows.length?'<div class="histwrap"><table class="histtbl"><thead><tr><th>수정 시각</th><th>수정한 사람</th><th>항목</th><th>변경 전</th><th>변경 후</th></tr></thead><tbody>'
    +rows.map(c=>'<tr><td>'+esc(c[0])+'</td><td>'+esc(c[1])+'</td><td>'+esc(c[2])+'</td><td class="hb">'+esc(c[3])+'</td><td class="ha">'+esc(c[4])+'</td></tr>').join('')+'</tbody></table></div>'
    :'<span class="fhint">표시할 변경 내용이 없습니다.</span>';
}
/* ---------- 심층 피드백 문항 선택 팝업 ---------- */
function sqpCompany(){const f=S.form;return isAdmin()?(f.company||'').trim():S.me.company;}
function openSqp(){
  const f=S.form;if(!f)return;const n=SURVEY_Q[f.survey]||0;if(!n)return;
  const co=sqpCompany(),cl=clientOf(co);
  const items=cl?S.sbItems.filter(x=>x.client_id===cl.client_id):[];
  const labs=[...new Set(items.map(x=>sqLabel(cl.client_id,x.group_id)))].sort((a,b)=>a.localeCompare(b,'ko'));
  const lead=(f.leadItem||'').trim().toLowerCase();
  const def=lead?(labs.find(l=>l.toLowerCase()===lead)||labs.find(l=>l.toLowerCase().includes(lead)||lead.includes(l.toLowerCase()))||''):'';
  S.sqp={sel:f.surveyQ.slice(0,n).map(x=>Object.assign({},x)),q:'',g:def,n,labs};S.memDrawer='sqp';
  $('drawerHost').innerHTML=sqpHtml();renderSqpList();const q=$('sqp-q')||$('sqp-new');q&&q.focus({preventScroll:true});
}
function sqpHtml(){
  const f=S.form,p=S.sqp,co=sqpCompany(),cl=clientOf(co);
  return '<div class="scrim sqpw-scrim" id="scrim"><div class="sqpw" role="dialog" aria-modal="true" aria-labelledby="sqpw-t">'
   +'<div class="sqpw-h"><div><h2 id="sqpw-t">심층 피드백 문항 고르기</h2><div class="when">'+esc(f.survey)+', 주관식 '+p.n+'개'+(co?' · '+esc(co):'')+'</div></div><button type="button" class="ic" data-act="closeRec" aria-label="닫기">'+IC.x+'</button></div>'
   +(cl?'<div class="sqpw-s"><input class="sch" id="sqp-q" type="search" aria-label="문항 검색" placeholder="문항 검색 (예: 처방, 환자)" autocomplete="off" value="'+esc(p.q)+'"></div>':'')
   +'<div class="sqpw-b">'+(cl?'<nav class="sqpw-g" aria-label="품목"><div class="sqpw-gt">품목</div><div id="sqpG" role="group" aria-label="품목"></div></nav>':'')
   +'<div class="sqpw-l">'+(cl?'':'<small class="hint">'+esc(co||'이 회사')+'는 문항은행이 연결되어 있지 않습니다. 아래에 문항을 직접 입력해 주세요.</small>')
   +'<div id="sqpSel"></div><div id="sqpList" class="pkl" role="list"></div></div></div>'
   +'<div class="sqpw-f"><div class="sqpw-new"><label class="l" for="sqp-new">원하는 문항이 없으면 직접 입력</label><div class="sqpw-nr"><textarea id="sqp-new" placeholder="새 주관식 문항 (직접 입력한 문항은 관리자가 확인합니다)"></textarea><button type="button" class="add" data-act="sqpAdd">+ 추가</button></div></div>'
   +'<div class="sqpw-a"><button type="button" class="go2" data-act="closeRec">취소</button><button type="button" class="go1" data-act="sqpDone" id="sqpDoneBtn">선택 완료</button></div></div>'
   +'</div></div>';
}
function renderSqpList(){
  const p=S.sqp;if(!p)return;const co=sqpCompany(),cl=clientOf(co);
  const q=p.q.trim().toLowerCase();const picked=k=>p.sel.some(x=>(x.src==='bank'?'b'+x.id:'c'+x.q)===k);
  let rows=[];
  const gEl=$('sqpG');if(gEl&&cl){const all=S.sbItems.filter(x=>x.client_id===cl.client_id);const cnt=l=>all.filter(x=>sqLabel(cl.client_id,x.group_id)===l).length;
    gEl.innerHTML=[['','전체',all.length]].concat((p.labs||[]).map(l=>[l,esc(l),cnt(l)]),[['custom','직접 입력 문항','']]).map(([v,t,c])=>'<button type="button" data-sqg="'+esc(v)+'" aria-pressed="'+(p.g===v)+'"><span>'+t+'</span>'+(c!==''?'<b>'+c+'</b>':'')+'</button>').join('');
    const on=gEl.querySelector('[aria-pressed="true"]');if(on&&!gEl.dataset.sc){on.scrollIntoView({block:'nearest'});gEl.dataset.sc='1';}}
  if(p.g!=='custom'&&cl)rows=S.sbItems.filter(x=>x.client_id===cl.client_id&&(!p.g||sqLabel(cl.client_id,x.group_id)===p.g)&&(!q||(x.subject+' '+x.description).toLowerCase().includes(q))).map(x=>({k:'b'+x.item_id,src:'bank',id:x.item_id,group:x.group_id,lab:sqLabel(cl.client_id,x.group_id),q:x.subject,d:x.description,t:QTYPE[x.qtype]||x.qtype,meta:'#'+x.item_id}));
  if(p.g!=='custom'&&cl)rows.sort((a,b)=>a.lab.localeCompare(b.lab,'ko'));
  if(!p.g||p.g==='custom'){const own=[...new Map(S.bank.filter(b=>b.company===co&&(!q||b.question.toLowerCase().includes(q))).map(b=>[b.question,b])).values()];
    rows=rows.concat(own.map(b=>({k:'c'+b.question,src:'custom',q:b.question,d:'',t:'직접 입력',meta:(b.item?b.item+' · ':'')+(b.survey_type||'')})));}
  const list=$('sqpList');const st=list?list.scrollTop:0;
  let lastLab=null;const head=r=>{if(r.src!=='bank'||p.g||r.lab===lastLab)return'';lastLab=r.lab;return'<div class="sqgh">'+esc(r.lab)+'</div>';};
  if(list)list.innerHTML=rows.length?rows.slice(0,300).map(r=>head(r)+'<label class="sqpi'+(picked(r.k)?' on':'')+'" role="listitem"><input type="checkbox" data-sqpick="'+esc(r.k)+'"'+(picked(r.k)?' checked':'')+'><span><span class="sqpq">'+esc(r.q)+'</span>'+(r.d?'<span class="sqpd">'+esc(r.d)+'</span>':'')+'<span class="sqpm"><span class="sqsrc '+(r.src==='bank'?'b':'c')+'">'+esc(r.t)+'</span> '+esc(r.meta)+'</span></span></label>').join('')+(rows.length>300?'<span class="fhint">검색 결과가 많아 300개까지 표시합니다. 검색어를 더 입력하세요.</span>':'')
    :'<span class="fhint">'+(cl?'조건에 맞는 문항이 없습니다.':'')+'</span>';
  const sel=$('sqpSel');
  if(sel)sel.innerHTML='<div class="sqhead"><b>선택한 문항</b> <span class="fhint">'+p.sel.length+' / '+p.n+'</span></div>'+(p.sel.length?'<ol class="sqlist">'+p.sel.map((x,i)=>'<li><span class="sqsrc '+(x.src==='bank'?'b':'c')+'">'+(x.src==='bank'?'문항은행':'직접 입력')+'</span>'+esc(x.q)+'<button type="button" class="linkbtn" data-sqprm="'+i+'">빼기</button></li>').join('')+'</ol>':'');
  const b=$('sqpDoneBtn');if(b)b.textContent='선택 완료 ('+p.sel.length+'/'+p.n+')';
  window.__sqpRows=rows;if(list)list.scrollTop=st;
}
function sqpToggle(k,on,el){
  const p=S.sqp;const r=(window.__sqpRows||[]).find(x=>x.k===k);if(!r)return;
  const i=p.sel.findIndex(x=>(x.src==='bank'?'b'+x.id:'c'+x.q)===k);
  if(on&&i<0){if(p.sel.length>=p.n){el.checked=false;toast(S.form.survey+'은(는) '+p.n+'문항까지 고를 수 있습니다. 다른 문항을 빼고 골라 주세요.');return;}
    p.sel.push(r.src==='bank'?{src:'bank',id:r.id,group:r.group,q:r.q}:{src:'custom',q:r.q});}
  else if(!on&&i>=0)p.sel.splice(i,1);
  renderSqpList();
}
function sqpAddCustom(){
  const p=S.sqp;const t=($('sqp-new').value||'').trim();
  if(t.length<5){toast('문항을 5글자 이상 입력하세요.');return;}
  if(p.sel.length>=p.n){toast(p.n+'문항을 이미 골랐습니다. 다른 문항을 빼고 추가해 주세요.');return;}
  if(p.sel.some(x=>x.q===t)){toast('이미 고른 문항입니다.');return;}
  p.sel.push({src:'custom',q:t});$('sqp-new').value='';renderSqpList();
}
function sqpDone(){const p=S.sqp;if(!p||!S.form)return;S.form.surveyQ=p.sel.slice(0,p.n);S.memDrawer=null;S.sqp=null;$('drawerHost').innerHTML='';renderPanel();}
/* ---------- admin: 심층 피드백 문항 ---------- */
async function loadSyncLog(){const r=await sb.from('survey_sync_log').select('*').order('id',{ascending:false}).limit(10);if(!r.error){S.syncLog=r.data;if(S.tab==='survey')renderSurveyPage();}}
function renderSurveyPage(){
  const cl=S.sbClients||[],logs=S.syncLog||[];const fmt=t=>{if(!t)return'-';const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes());};
  const nameOf=id=>{const m=(S.mem.list||[]).find(x=>x.id===id);return m?m.name:'';};
  if(!S.mem.loaded&&!S.mem.loading){S.mem.loading=true;loadMembers().then(()=>{S.mem.loading=false;if(S.tab==='survey')renderSurveyPage();});}
  let h='<div class="toolbar"><div><h1>심층 피드백 문항</h1><p class="sub">빌웨이 설문 관리자 문항은행을 사내 PC 수집 프로그램이 매일 오전 8시에 받아 통째로 갱신합니다. 바로 갱신하려면 그 PC에서 ‘지금 수집’을 실행하세요. 클라이언트 ID에 연결된 제약사 회원만 해당 문항을 보고 고를 수 있습니다.</p></div></div>';
  h+='<h2 class="h2s">클라이언트 ↔ 제약사 연결</h2><div class="listbox"><table class="list" style="min-width:560px"><thead><tr><th>클라이언트 ID</th><th>제약사(회원 소속명과 같게)</th><th>사용</th><th>문항 수</th><th></th></tr></thead><tbody>'
   +cl.map(c=>'<tr><td>'+c.client_id+'</td><td><input id="sc-co-'+c.client_id+'" value="'+esc(c.company)+'" aria-label="클라이언트 '+c.client_id+' 제약사"></td><td><input type="checkbox" id="sc-on-'+c.client_id+'"'+(c.active?' checked':'')+' aria-label="사용"></td><td>'+S.sbItems.filter(x=>x.client_id===c.client_id).length+'</td><td><button type="button" class="btn sm" data-scsave="'+c.client_id+'">저장</button></td></tr>').join('')
   +'<tr><td><input id="sc-new-id" type="number" min="1" placeholder="ID" aria-label="새 클라이언트 ID" style="width:80px"></td><td><input id="sc-new-co" placeholder="예) 한미약품" aria-label="새 제약사"></td><td></td><td></td><td><button type="button" class="btn sm" data-act="scAdd">+ 추가</button></td></tr></tbody></table></div>';
  const gs=[];cl.forEach(c=>{const ids=[...new Set(S.sbItems.filter(x=>x.client_id===c.client_id).map(x=>x.group_id))].filter(x=>x!=null);ids.forEach(g=>gs.push([c,g]));});
  h+='<h2 class="h2s">문항 그룹 ↔ 품목 <span class="fhint">신청서 문항 선택 창은 여기의 품목명으로 묶어 보여줍니다. 비워 두면 그룹 이름을 씁니다.</span></h2><div class="listbox"><table class="list" style="min-width:620px"><thead><tr><th>클라이언트</th><th>그룹</th><th>그룹 이름(문항은행)</th><th>품목</th><th>문항 수</th><th></th></tr></thead><tbody>'
   +(gs.length?gs.map(([c,g])=>{const r=(S.sbGroups||[]).find(x=>x.client_id===c.client_id&&x.group_id===g)||{};const id=c.client_id+'-'+g;return '<tr><td>'+esc(c.company)+'</td><td>'+g+'</td><td>'+esc(r.name||'-')+'</td><td><input id="sg-'+id+'" value="'+esc(r.item||'')+'" placeholder="예) 품목명" aria-label="그룹 '+g+' 품목"></td><td>'+S.sbItems.filter(x=>x.client_id===c.client_id&&x.group_id===g).length+'</td><td><button type="button" class="btn sm" data-sgsave="'+id+'">저장</button></td></tr>';}).join(''):'<tr><td colspan="6">아직 수집된 문항 그룹이 없습니다.</td></tr>')+'</tbody></table></div>';
  h+='<h2 class="h2s">최근 갱신 기록</h2><div class="listbox"><table class="list" style="min-width:560px"><thead><tr><th>시각</th><th>클라이언트</th><th>결과</th><th>문항</th><th>내용</th></tr></thead><tbody>'
   +(logs.length?logs.map(l=>'<tr><td>'+fmt(l.created_at)+'</td><td>'+(l.client_id??'-')+'</td><td>'+(l.ok?'<b style="color:var(--ok-ink)">성공</b>':'<b style="color:var(--req-ink,#b91c1c)">실패</b>')+'</td><td>'+(l.items||'')+'</td><td>'+esc(l.message)+'</td></tr>').join(''):'<tr><td colspan="5">아직 갱신 기록이 없습니다.</td></tr>')+'</tbody></table></div>';
  const custom=S.bank||[];
  h+='<h2 class="h2s">직접 입력 문항 <span class="fhint">PM이 신청서에서 새로 입력한 문항 ('+custom.length+')</span></h2><div class="listbox"><table class="list" style="min-width:760px"><thead><tr><th>입력일</th><th>제약사</th><th>품목</th><th>유형</th><th>문항</th><th>입력자</th><th>일정</th></tr></thead><tbody>'
   +(custom.length?custom.map(b=>'<tr><td>'+fmt(b.created_at)+'</td><td>'+esc(b.company)+'</td><td>'+esc(b.item||'-')+'</td><td>'+esc(b.survey_type||'-')+'</td><td style="white-space:normal;min-width:260px">'+esc(b.question)+'</td><td>'+esc(nameOf(b.created_by)||'-')+'</td><td>'+(b.slot_key?esc(slotLabel(b.slot_key)):'-')+'</td></tr>').join(''):'<tr><td colspan="7">직접 입력된 문항이 없습니다.</td></tr>')+'</tbody></table></div>';
  $('main').innerHTML=h;
}
async function saveSurveyClient(id){
  let r;
  if(id==null){const nid=Number($('sc-new-id').value),co=($('sc-new-co').value||'').trim();if(!nid||co.length<2){toast('클라이언트 ID와 제약사명을 입력하세요.');return;}r=await sb.from('survey_clients').insert({client_id:nid,company:co});}
  else{const co=($('sc-co-'+id).value||'').trim();if(co.length<2){toast('제약사명을 입력하세요.');return;}r=await sb.from('survey_clients').update({company:co,active:$('sc-on-'+id).checked}).eq('client_id',id);}
  if(r.error){toast(errMsg(r.error,'저장하지 못했습니다.'));return;}toast('저장했습니다. 새 클라이언트 문항은 다음 갱신 때 들어옵니다.');loadBank();
}
async function saveSurveyGroup(id){
  const [c,g]=id.split('-').map(Number);const v=($('sg-'+id).value||'').trim();
  const r=await sb.from('survey_bank_groups').upsert({client_id:c,group_id:g,item:v},{onConflict:'client_id,group_id'});
  if(r.error){toast(errMsg(r.error,'저장하지 못했습니다.'));return;}toast('저장했습니다.');loadBank();
}
async function syncSurveyNow(){
  toast('문항은행을 갱신하는 중입니다… (최대 1분)');
  const r=await sb.functions.invoke('sync-survey-bank',{body:{}});
  const d=r.data||{};toast(r.error?'갱신하지 못했습니다. 아래 갱신 기록을 확인하세요.':d.skipped?'방금 갱신했습니다. 2분 뒤에 다시 시도하세요.':'갱신했습니다.');
  loadBank();loadSyncLog();
}
async function saveProgress(){
  const a=S.apps[S.sel];const pg=$('pg-sel').value;if(pg===a.progress){toast('바뀐 내용이 없습니다.');return;}
  const r=await sb.rpc('set_progress',{p_slot_key:S.sel,p_progress:pg});
  if(r.error){toast(errMsg(r.error,'진행 상태를 바꾸지 못했습니다.'));return;}
  if(pg==='취소'){closePanel();toast('취소로 바꿨습니다. 취소된 일정은 달력에서 빠지고 운영팀이 관리합니다.');scheduleRefresh();return;}
  a.progress=pg;renderPanel();renderCal();toast('진행 상태를 '+pg+'(으)로 바꿨습니다. 운영팀에 알림이 갑니다.');scheduleRefresh();
}
async function doCancel(){
  const a=S.apps[S.sel];const key=S.sel;
  const r=await sb.from('applications').delete().eq('id',a.id);
  if(r.error){toast(errMsg(r.error,'취소하지 못했습니다. 다시 시도하세요.'));return;}
  delete S.apps[key];S.locks.delete(key);S.sel=null;S.mode=null;S.confirmCancel=false;renderCal();renderPanel();renderSummary();toast(isAdmin()?'삭제했습니다.':'신청을 취소했습니다.');
}
function vendorDetailHtml(){
  const a=S.apps[S.sel];const st=ST[a.status];
  let h='<div class="pb"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="meta">'+esc(a.acad)+' · '+esc(a.type)+' · '+esc(a.mode)+'</span></div>';
  if(a.adjustNote)h+='<div class="note adj">'+esc(a.adjustNote)+'</div>';
  const sp=speakersText(a,'\n')||'-';
  const rows=[['회사',a.company],['행사명',a.title],['연제',a.topic||'-'],[isSympo(a)?'좌장 · 연자 · 주제':'연자 · 소속',sp],['카테고리',catLabel(a.cat)||'-'],['리드 품목',a.leadItem||'-'],['품목',a.item||'-'],['모집 인원',a.recruit?fmtN(a.recruit)+'명':'-'],['심층 피드백',a.surveyOn?'신청 · '+a.survey:'미신청'],['신청 PM',a.pm||'-'],
    ['진행 시간',timeText(a)||'-'],['웨비나 진행',a.progress],['설문 진행',surveyStText(a)],['CID',a.adm.cid||'-'],['채널',a.adm.channel||'-'],['장소',a.adm.place||'-'],['행사 담당자',a.adm.manager||'-'],['PM(내부)',a.adm.pmInternal||'-'],['설문 배포',a.adm.surveyDist||'-'],['다시보기',a.adm.replay||'-']];
  h+='<dl class="kv">'+rows.map(r=>'<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl>';
  h+='<div class="note info">외주사 계정은 조회만 가능합니다. 변경이 필요하면 닥터빌 운영팀에 요청하세요.</div>';
  return h+'</div>';
}
function renderMine(){
  if(isVendor())return renderVendorList();
  const rows=Object.entries(S.apps).sort((x,y)=>(x[0].slice(0,10)+(x[1].startTime||x[0].split('_')[1]))<(y[0].slice(0,10)+(y[1].startTime||y[0].split('_')[1]))?-1:1);
  let h='<div class="top"><h1>내 신청 현황</h1><p class="sub">'+esc(S.me.company)+' 소속으로 신청된 일정입니다.</p></div>';
  if(!rows.length)h+='<div class="empty">아직 신청한 일정이 없습니다. ‘일정 신청’에서 빈자리를 눌러 신청해 주세요.</div>';
  else h+='<div class="rows">'+rows.map(([k,a])=>{const pg=a.progress&&a.progress!=='진행예정'?' · '+a.progress:'';const it=a.leadItem||a.item;
    return '<button type="button" class="row" data-goto="'+k+'"><span class="k"><b>'+esc(dLabel(k.slice(0,10)))+'</b><small>'+esc(timeText(a)||(k.split('_')[1]==='L'?'점심':'저녁'))+'</small></span><span><b>'+esc(a.title)+'</b><small>'+esc((it?it+', ':'')+(a.slot>3?'외부 플랫폼 단독 송출':'닥터빌 송출')+pg)+'</small></span><span class="k ty">'+esc(a.type)+'</span><span class="tag2 '+(a.status==='ok'?'ok':a.status==='adj'?'adj':'wt')+'">'+ST[a.status].label+'</span></button>';}).join('')+'</div>';
  $('main').innerHTML=h;
}
function renderVendorList(){
  const rows=Object.entries(S.apps).sort((x,y)=>sortKey(x[0])<sortKey(y[0])?-1:1);
  let h='<div class="toolbar"><div><h1>배정 목록</h1><p class="sub">'+esc(S.me.company)+'에 배정된 세미나입니다.</p></div></div>';
  if(!rows.length)h+='<div class="listbox"><div class="empty">아직 배정된 세미나가 없습니다. 배정되면 알림으로 안내드립니다.</div></div>';
  else{
    h+='<div class="listbox"><table class="list"><thead><tr><th>일정</th><th>시간</th><th>회사</th><th>유형</th><th>송출형태</th><th>행사명</th><th>연자</th><th>CID</th><th>채널</th><th>진행</th><th>상태</th><th></th></tr></thead><tbody>';
    rows.forEach(([k,a])=>{
      h+='<tr><td style="white-space:nowrap">'+esc(slotLabel(k))+'</td><td style="white-space:nowrap">'+esc(timeText(a)||'-')+'</td><td>'+esc(a.company)+'</td><td style="white-space:nowrap">'+esc(a.type)+'</td><td>'+esc(a.mode)+'</td><td>'+esc(a.title)+'</td><td>'+esc(speakersText(a,', ')||'-')+'</td><td>'+esc(a.adm.cid||'-')+'</td><td>'+esc(a.adm.channel||'-')+'</td><td>'+esc(a.progress)+'</td><td><span class="stbadge p-'+a.status+'" style="font-size:12px">'+ST[a.status].label+'</span></td><td><button type="button" class="btn sm" data-goto="'+k+'">보기</button></td></tr>';
    });
    h+='</tbody></table></div>';
  }
  $('main').innerHTML=h;
}

/* ---------- admin ledger ---------- */
const MONEY=new Set(['기본 금액','심층 피드백 지급','심층 피드백 청구','최종 금액']);
const NUMS=new Set(['모집 인원','신청자 수','참석자 수','설문 참여자 수']);
const WRAP=new Set(['행사명','연제','강사명(소속)','설문 문항','장소·대관','현장 지원']);
const COLS=[
 ['no.',(a,k,i)=>i+1],['상태',a=>ST[a.status].label],['웨비나 진행',a=>a.progress],['일시',a=>a.date],['시간',a=>timeText(a)||((a.meal==='L'?'점심':'저녁')+' '+a.slot+'번')],
 ['CID',a=>a.adm.cid],['설문 진행',a=>surveyStText(a)],['설문 배포',a=>a.adm.surveyDist],['유형',a=>a.type],['송출형태',a=>a.mode],['송출 플랫폼',a=>{const p=pfFor(a.slot,a);return p?p.name:'외부(미지정)';}],['진행업체',a=>vendorName(a.vendorId)||a.adm.vendor],['채널',a=>a.adm.channel],['장소·대관',a=>venueText(a)||a.adm.place],['현장 지원',a=>a.onsite?(a.onsiteReason||'필요'):''],['재송출 동의',a=>a.rebroadcast?'동의':'미동의'],['행사 담당자',a=>a.adm.manager],
 ['구분',a=>a.acad],['회사',a=>a.company],['카테고리',a=>catLabel(a.cat)],['리드 품목',a=>a.leadItem],['품목',a=>a.item],['PM(내부)',a=>a.adm.pmInternal],
 ['행사명',a=>a.title],['연제',a=>a.topic],['강사명(소속)',a=>speakersText(a,'; ')],['PM',a=>a.pm],['설문 유형',a=>a.surveyOn?a.survey:'미신청'],['설문 문항',a=>(a.surveyQ||[]).map((q,i)=>(i+1)+'. '+sqText(q)+(q.src==='custom'?'(직접 입력)':'')).join(' / ')],['문항 확정',a=>sqStateText(a)],
 ['모집 인원',a=>nOrBlank(a.recruit)],['신청자 수',a=>nOrBlank(a.adm.applicants)],['참석자 수',a=>nOrBlank(a.adm.attendees)],['설문 참여자 수',a=>nOrBlank(a.adm.surveyParticipants)],
 ['개인정보동의',a=>a.adm.privacy],['질문',a=>a.adm.questions],['다시보기',a=>a.adm.replay],
 ['심층 피드백 지급 여부',a=>a.adm.surveyPaid],['기본 금액',a=>basePrice(a)],['심층 피드백 지급',a=>nOrBlank(a.adm.surveyPay)],['심층 피드백 청구',a=>nOrBlank(a.adm.surveyBill)],['최종 금액',a=>finalPrice(a)]
];
function ledgerRows(){
  const al=S.al;let from='',to='';
  if(al.scope==='month'){from=al.y+'-'+pad(al.m+1)+'-01';to=al.y+'-'+pad(al.m+1)+'-31';}
  else if(al.scope==='range'){from=al.from;to=al.to;}
  const q=al.q.trim().toLowerCase();
  return Object.entries(S.apps).filter(([k,a])=>{
    if(from&&a.date<from)return false;if(to&&a.date>to)return false;
    if(al.st!=='all'&&a.status!==al.st)return false;
    if(q){const hay=[a.leadItem,a.item,a.company,a.title,a.topic].join(' ').toLowerCase();if(!hay.includes(q))return false;}
    return true;
  }).sort((x,y)=>sortKey(x[0])<sortKey(y[0])?-1:1);
}
function periodLabel(){const al=S.al;if(al.scope==='all')return'전체 기간';if(al.scope==='month')return al.y+'년 '+(al.m+1)+'월';return (al.from||'처음')+' ~ '+(al.to||'끝');}
function renderLedgerShell(){
  const al=S.al;
  let h='<div class="toolbar"><div><h1>전체 신청 현황</h1><p class="sub">행의 ‘기록’을 눌러 신청 PM과 협의한 내용을 추가로 기록하세요.</p></div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-act="expXlsx">Excel 내려받기</button><button type="button" class="btn" data-act="expPdf">PDF 내려받기</button><button type="button" class="btn" data-act="backupAll" title="전체 테이블을 시트별로 저장">전체 백업(.xlsx)</button></div></div>';
  h+='<div class="filters"><div class="fld"><span class="lbl">보기</span><div class="seg" role="group" aria-label="기간 보기">'+[['all','전체'],['month','월별'],['range','기간 지정']].map(([v,l])=>'<button type="button" data-scope="'+v+'" aria-pressed="'+(al.scope===v)+'">'+l+'</button>').join('')+'</div></div>';
  if(al.scope==='month')h+='<div class="fld"><span class="lbl">월</span><div class="monthnav"><button type="button" class="iconbtn" data-act="alPrev" aria-label="이전 달" style="width:40px;height:40px"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><span class="m" style="font-size:16px;min-width:100px">'+al.y+'년 '+(al.m+1)+'월</span><button type="button" class="iconbtn" data-act="alNext" aria-label="다음 달" style="width:40px;height:40px"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div></div>';
  if(al.scope==='range')h+='<div class="fld"><label for="al-from">시작일</label><input type="date" id="al-from" value="'+esc(al.from)+'"></div><div class="fld"><label for="al-to">종료일</label><input type="date" id="al-to" value="'+esc(al.to)+'"></div>';
  h+='<div class="fld"><label for="al-st">상태</label><select id="al-st"><option value="all">전체 상태</option>'+STATUS_ORDER.map(k=>'<option value="'+k+'"'+(al.st===k?' selected':'')+'>'+ST[k].label+'</option>').join('')+'</select></div>'
   +'<div class="fld grow"><label for="al-q">검색</label><input type="search" id="al-q" placeholder="리드 품목 · 품목 · 회사 · 행사명 · 연제" value="'+esc(al.q)+'"></div></div><div id="ledger"></div>';
  $('main').innerHTML=h;renderLedger();
}
function renderLedger(){
  const el=$('ledger');if(!el)return;
  const rows=ledgerRows();
  let sumFinal=0;rows.forEach(([k,a])=>{const f=finalPrice(a);if(typeof f==='number')sumFinal+=f;});
  let h='<div class="ledgerhead"><span>'+esc(periodLabel())+' · <b>'+rows.length+'</b>건</span><span>최종 금액 합계 <b>'+won(sumFinal)+'</b></span></div>';
  if(!rows.length){el.innerHTML=h+'<div class="listbox"><div class="empty">조건에 맞는 신청이 없습니다. 기간이나 검색어를 바꿔 보세요.</div></div>';return;}
  h+='<div class="ledger"><table class="full"><thead><tr><th class="first">기록</th>'+COLS.map(c=>'<th>'+c[0]+'</th>').join('')+'</tr></thead><tbody>';
  rows.forEach(([k,a],i)=>{
    h+='<tr><td class="first"><button type="button" class="btn sm" data-rec="'+k+'">기록</button></td>';
    COLS.forEach(([lab,fn])=>{
      const v=fn(a,k,i);
      if(lab==='상태'){h+='<td><span class="stbadge p-'+a.status+'" style="font-size:11px">'+v+'</span></td>';return;}
      const isNum=MONEY.has(lab)||NUMS.has(lab);
      const disp=v===''?'-':(isNum&&typeof v==='number'?fmtN(v):v);
      const auto=lab==='최종 금액'&&a.adm.finalPrice===''&&typeof v==='number';
      h+='<td class="'+(isNum?'num':'')+(WRAP.has(lab)?' wrapcell':'')+(v===''||auto?' muted':'')+'"'+(auto?' title="기본 금액 + 심층 피드백 청구 자동 계산"':'')+'>'+esc(disp)+'</td>';
    });
    h+='</tr>';
  });
  h+='</tbody></table></div><p style="font-size:12px;color:var(--ink-3);margin:8px 0 0">회색 금액은 기본 금액 + 심층 피드백 청구로 자동 계산된 값입니다. ‘기록’에서 최종 금액을 직접 입력하면 그 값이 우선합니다.</p>';
  el.innerHTML=h;
}
const ADMF=[
 ['운영 정보',[['cid','CID',''],['vendor','진행업체',''],['channel','채널','예) 줌 / 유튜브 / 닥터빌'],['manager','행사 담당자','이름 / 연락처'],['pmInternal','PM(내부)',''],['surveyDist','설문 배포','예) 배포 / 미배포']]],
 ['행사 결과',[['applicants','신청자 수',''],['attendees','참석자 수',''],['surveyParticipants','설문 참여자 수',''],['questions','질문','예) 12건'],['replay','다시보기 여부',''],['privacy','개인정보동의','예) 동의 1,240명']]],
 ['정산',[['surveyPaid','심층 피드백 지급 여부',''],['basePrice','기본 금액',''],['surveyPay','심층 피드백 지급',''],['surveyBill','심층 피드백 청구',''],['finalPrice','최종 금액','']]]
];
function openRecord(key){
  const a=S.apps[key];if(!a)return;S.drawer=key;
  const autoBase=a.acad==='비학술'?'산정 제외':(a.priceList!=null?fmtN(a.priceList):'');
  let h='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">'+esc(slotLabel(key))+'</div><div id="dr-t" style="font-size:17px;font-weight:700">'+esc(a.title)+'</div><div style="font-size:13px;color:var(--ink-2)">'+esc(a.company)+' · '+esc(a.acad)+' · '+esc(a.type)+' · '+esc(a.mode)+' · 신청 PM '+esc(a.pm||'-')+'</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  h+='<div class="sec"><h2>진행 상태</h2><div class="row2"><div class="fld"><label for="rc-st">상태</label><select id="rc-st">'+STATUS_ORDER.map(k=>'<option value="'+k+'"'+(k===a.status?' selected':'')+'>'+ST[k].label+'</option>').join('')+'</select></div>'
   +'<div class="fld"><label for="rc-lead">리드 품목</label><input id="rc-lead" value="'+esc(a.leadItem)+'"></div></div>'
   +'<div class="row2"><div class="fld"><label for="rc-pg">웨비나 진행</label><select id="rc-pg">'+opt(PROGRESS,a.progress)+'</select></div>'
   +'<div class="fld"><label for="rc-ss">설문 진행</label><select id="rc-ss"><option value="">'+(a.surveyOn?'준비 전':'해당 없음')+'</option>'+opt(SURVEY_ST,a.surveyStatus)+'</select></div></div>'
   +'<div style="font-size:13px;color:var(--ink-2)">진행 시간 <b>'+esc(timeText(a)||'미입력')+'</b> · 변경은 일정 상세의 ‘내용 수정’에서</div>'
   +'<div class="fld"><label for="rc-note">조정 · 안내 메모 (신청자에게 표시)</label><textarea id="rc-note">'+esc(a.adjustNote||'')+'</textarea></div>'
   +'<span style="font-size:12px;color:var(--ink-3)">상태가 바뀌면 신청자에게, 진행업체를 배정하면 해당 업체 계정에 자동으로 알림이 갑니다. 진행업체는 ‘진행업체’ 메뉴에서 등록합니다.</span></div>';
  ADMF.forEach(([sec,fs])=>{
    h+='<div class="sec"><h2>'+sec+'</h2><div class="row2">';
    fs.forEach(([id,l,ph])=>{
      let p=ph;if(id==='basePrice')p='비우면 자동: '+(autoBase||'없음');if(id==='finalPrice')p='비우면 기본 금액 + 심층 피드백 청구';
      if(id==='vendor'){h+='<div class="fld"><label for="rc-vendor">진행업체 (배정)</label>'+vendorSelect('rc-vendor',a.vendorId)+'</div>';return;}
      h+=admField('rc-',id,l,p,a.adm[id]);
    });
    h+='</div></div>';
  });
  if(a.surveyOn){const nq=SURVEY_Q[a.survey]||0;const qs=a.surveyQ||[];
    h+='<div class="sec"><h2>심층 피드백 문항 <span class="sqstate '+(a.sqConfirmed?'ok':'wait')+'">'+esc(sqStateText(a)||'해당 없음')+'</span></h2>'
     +'<div style="font-size:13px;color:var(--ink-2)">설문 유형 <b>'+esc(a.survey||'-')+'</b>'+(nq?' · 주관식 '+nq+'문항':' · 주관식 문항 없음')+(a.sqConfirmed&&a.sqConfirmedAt?' · 확정 '+esc(fmtDate(a.sqConfirmedAt)):'')+'</div>';
    if(nq&&!qs.length)h+='<div class="note info">PM이 아직 문항을 고르거나 입력하지 않았습니다.</div>';
    qs.forEach((q,i)=>{h+='<div class="fld"><label for="rc-sq-'+i+'">'+(i+1)+'번 문항 <span class="sqsrc '+(q.src==='bank'?'b':'c')+'">'+(q.src==='bank'?'문항은행'+(q.id?' #'+q.id:''):'직접 입력')+'</span>'+(q.edited?' <span class="fhint">(관리자 수정)</span>':'')+'</label><textarea id="rc-sq-'+i+'" rows="2">'+esc(sqText(q))+'</textarea></div>';});
    if(nq)h+='<label class="chk"><input type="checkbox" id="rc-sqc"'+(a.sqConfirmed?' checked':'')+(qs.length?'':' disabled')+'>이 문항으로 확정합니다</label><span class="fhint">문구를 고친 뒤 확정할 수 있습니다. PM이 문항을 바꾸면 확정이 자동으로 풀립니다.</span>';
    h+='</div>';}
  h+='<div class="sec"><h2>신청 내용</h2><dl class="kv">'+[['카테고리',catLabel(a.cat)||'-'],['품목',a.item||'-'],['연제',a.topic||'-'],['강사명(소속)',speakersText(a,'\n')||'-'],['모집 인원',a.recruit?fmtN(a.recruit)+'명':'-'],['설문 유형',a.surveyOn?a.survey:'미신청'],['신청자',a.applicant||'-']].map(r=>'<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl></div>';
  h+='<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="saveRec">기록 저장</button><button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('drawerHost').innerHTML=h;$('rc-st').focus();
}
function closeRecord(){const wasSq=S.memDrawer==='sqp';S.drawer=null;S.memDrawer=null;S.sqp=null;$('drawerHost').innerHTML='';if(wasSq){renderPanel();return;}if(S.tab==='all')renderLedger();if(S.tab==='members')renderMembers();if(S.tab==='vendors')renderVendorsPage();}
/* ---------- admin: 진행업체 ---------- */
function renderVendorsPage(){
  if(!S.mem.loaded&&!S.mem.loading){S.mem.loading=true;loadMembers().then(()=>{S.mem.loading=false;if(S.tab==='vendors')renderVendorsPage();});}
  let h='<div class="toolbar"><div><h1>진행업체</h1><p class="sub">세미나를 진행하는 업체(외주사)를 등록 · 관리합니다. 일정 상세의 ‘운영 관리’에서 업체를 배정하면 해당 업체 계정에 알림이 갑니다.</p></div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary sm" style="height:44px" data-act="newVendor">+ 진행업체 등록</button><button type="button" class="btn" style="height:44px" data-act="newVendorAcc">+ 업체 계정 생성</button></div></div>';
  if(!S.vendors.length)h+='<div class="listbox"><div class="empty">등록된 진행업체가 없습니다. ‘+ 진행업체 등록’으로 추가하세요.</div></div>';
  else{
    h+='<div class="listbox"><table class="list" style="min-width:760px"><thead><tr><th>업체명</th><th>담당자</th><th>연락처</th><th>메모</th><th>계정</th><th>배정 세미나</th><th>등록일</th><th></th></tr></thead><tbody>'
     +S.vendors.map(v=>'<tr><td><b>'+esc(v.name)+'</b></td><td>'+esc(v.contact_name||'-')+'</td><td>'+esc(v.contact_phone||'-')+'</td><td class="wrapcell">'+esc(v.memo||'-')+'</td><td class="num">'+(S.mem.loaded?S.mem.list.filter(p=>p.vendor_id===v.id).length:'…')+'</td><td class="num">'+Object.values(S.apps).filter(a=>a.vendorId===v.id).length+'</td><td class="num">'+fmtDate(v.created_at)+'</td><td><button type="button" class="btn sm" data-vend="'+v.id+'">수정</button></td></tr>').join('')
     +'</tbody></table></div>';
  }
  const ext=S.platforms.filter(p=>!p.is_doctorville);
  h+='<div class="toolbar" style="margin-top:28px"><div><h2 style="font-size:18px;margin:0">송출 플랫폼</h2><p class="sub">달력 4·5번 칸(외부 플랫폼 단독 송출)에 표시할 플랫폼과 로고를 관리합니다. 신청 건별 플랫폼은 일정 상세 ‘운영 관리’에서 바꿀 수 있습니다.</p></div>'
   +'<button type="button" class="btn primary sm" style="height:44px" data-act="newPf">+ 플랫폼 등록</button></div>';
  h+='<div class="listbox"><table class="list" style="min-width:560px"><thead><tr><th>아이콘</th><th>플랫폼</th><th>구분</th><th>사용</th><th></th></tr></thead><tbody>'
   +S.platforms.map(p=>'<tr><td>'+pfIcon(p)+'</td><td><b>'+esc(p.name)+'</b></td><td>'+(p.is_doctorville?'닥터빌(1~3번)':'외부 플랫폼')+'</td><td>'+(p.active?'사용':'중지')+'</td><td><button type="button" class="btn sm" data-pf="'+p.id+'">수정</button></td></tr>').join('')+'</tbody></table></div>';
  h+='<div class="filters" style="margin-top:12px">'+[4,5].map(n=>'<div class="fld"><label for="spf-'+n+'">'+n+'번 칸 기본 플랫폼</label><select id="spf-'+n+'"><option value="">미지정</option>'+ext.map(p=>'<option value="'+p.id+'"'+(p.id===S.slotPf[n]?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></div>').join('')
   +'<div class="fld" style="justify-content:flex-end"><button type="button" class="btn" style="height:40px" data-act="saveSlotPf">기본 플랫폼 저장</button></div></div>';
  $('main').innerHTML=h;
}
function openPlatform(id){
  const p=id==='new'?{name:'',short:'',color:'#059669',logo_url:'',active:true,is_doctorville:false}:pfById(id);if(!p)return;S.memDrawer='pf';S.pfEdit=id;
  $('drawerHost').innerHTML='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="pf-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">송출 플랫폼</div><div id="pf-t" style="font-size:17px;font-weight:700">'+(id==='new'?'플랫폼 등록':esc(p.name))+'</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
   +'<div class="sec"><div class="fld"><label for="pf-name">플랫폼명 <span class="req-mark">*</span></label><input id="pf-name" value="'+esc(p.name)+'"'+(p.is_doctorville?' readonly':'')+'></div>'
   +'<div class="row2"><div class="fld"><label for="pf-short">아이콘 글자 (2~3자)</label><input id="pf-short" maxlength="3" value="'+esc(p.short)+'"></div><div class="fld"><label for="pf-color">아이콘 색</label><input id="pf-color" type="color" value="'+esc(p.color||'#475569')+'"></div></div>'
   +'<div class="fld"><label for="pf-logo">로고 이미지 주소 (선택)</label><input id="pf-logo" placeholder="https://…/logo.png — 넣으면 글자 대신 로고 표시" value="'+esc(p.logo_url)+'"></div>'
   +(p.is_doctorville?'':'<label class="chk"><input type="checkbox" id="pf-active"'+(p.active?' checked':'')+'>사용</label>')
   +'<div class="err" role="alert" id="pf-err" hidden></div></div>'
   +'<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="savePf">저장</button><button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('pf-name').focus();
}
async function savePlatform(){
  const id=S.pfEdit;const v=x=>($(x).value||'').trim();const fail=m=>{const e=$('pf-err');e.textContent=m;e.hidden=false;};
  const row={name:v('pf-name'),short:v('pf-short'),color:$('pf-color').value,logo_url:v('pf-logo')};if($('pf-active'))row.active=$('pf-active').checked;
  if(row.name.length<2)return fail('플랫폼명을 2글자 이상 입력하세요.');if(row.logo_url&&!/^https:\/\//.test(row.logo_url))return fail('로고 주소는 https:// 로 시작해야 합니다.');
  const r=id==='new'?await sb.from('platforms').insert(row):await sb.from('platforms').update(row).eq('id',id);
  if(r.error)return fail(errMsg(r.error,'저장하지 못했습니다.'));toast('저장했습니다.');closeRecord();loadPlatforms();
}
async function saveSlotPlatforms(){
  const rows=[4,5].map(n=>({slot:n,platform_id:$('spf-'+n).value===''?null:Number($('spf-'+n).value)}));
  const r=await sb.from('slot_platforms').upsert(rows);if(r.error){toast(errMsg(r.error,'저장하지 못했습니다.'));return;}toast('기본 플랫폼을 저장했습니다.');loadPlatforms();
}
function openVendor(id){
  const v=id==='new'?{name:'',contact_name:'',contact_phone:'',memo:''}:S.vendors.find(x=>x.id===id);if(!v)return;S.memDrawer='vendor';S.vEdit=id;
  const accs=S.mem.loaded?S.mem.list.filter(p=>p.vendor_id===v.id).length:0,asg=id==='new'?0:Object.values(S.apps).filter(a=>a.vendorId===v.id).length;
  let h='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="vd-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">진행업체</div><div id="vd-t" style="font-size:17px;font-weight:700">'+(id==='new'?'진행업체 등록':esc(v.name))+'</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
   +'<div class="sec"><div class="fld"><label for="vd-name">업체명 <span class="req-mark">*</span></label><input id="vd-name" value="'+esc(v.name)+'"></div>'
   +'<div class="row2"><div class="fld"><label for="vd-cn">담당자</label><input id="vd-cn" value="'+esc(v.contact_name||'')+'"></div><div class="fld"><label for="vd-cp">연락처</label><input id="vd-cp" placeholder="전화 / 이메일" value="'+esc(v.contact_phone||'')+'"></div></div>'
   +'<div class="fld"><label for="vd-memo">메모</label><textarea id="vd-memo" placeholder="계약 · 진행 범위 등 내부 메모">'+esc(v.memo||'')+'</textarea></div>'
   +'<div class="err" role="alert" id="vd-err" hidden></div>'
   +(id!=='new'?'<span style="font-size:12px;color:var(--ink-3)">계정 '+accs+'개 · 배정 세미나 '+asg+'건'+(accs||asg?' — 계정이나 배정 세미나가 있으면 삭제할 수 없습니다.':'')+'</span>':'')+'</div>'
   +'<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="saveVendor">저장</button>'+(id!=='new'&&!accs&&!asg?'<button type="button" class="btn danger" data-act="delVendor">삭제</button>':'')+'<button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('drawerHost').innerHTML=h;$('vd-name').focus();
}
async function saveVendor(){
  const id=S.vEdit;const v=x=>($(x).value||'').trim();
  const row={name:v('vd-name'),contact_name:v('vd-cn'),contact_phone:v('vd-cp'),memo:v('vd-memo')};
  const fail=m=>{const e=$('vd-err');e.textContent=m;e.hidden=false;};
  if(row.name.length<2)return fail('업체명을 2글자 이상 입력하세요.');
  if(S.vendors.some(x=>x.name===row.name&&x.id!==id))return fail('이미 등록된 업체명입니다.');
  const r=id==='new'?await sb.from('vendors').insert(row).select().single():await sb.from('vendors').update(row).eq('id',id).select().single();
  if(r.error)return fail(errMsg(r.error,'저장하지 못했습니다.'));
  await loadVendors();toast(id==='new'?'진행업체를 등록했습니다.':'저장했습니다.');closeRecord();
}
async function delVendor(){
  const id=S.vEdit;const r=await sb.from('vendors').delete().eq('id',id);
  if(r.error){toast(errMsg(r.error,'삭제하지 못했습니다.'));return;}
  await loadVendors();toast('삭제했습니다.');closeRecord();
}
async function saveRecord(){
  const key=S.drawer;const a=S.apps[key];if(!a)return;
  const adm={application_id:a.id};
  const vid=$('rc-vendor').value===''?null:Number($('rc-vendor').value);
  ADMF.forEach(([s,fs])=>fs.forEach(([id])=>{if(id==='vendor'){adm.vendor=vid?vendorName(vid):'';return;}const v=$('rc-'+id).value.trim();adm[ADMMAP[id]]=ADMNUM.has(id)?(v===''?null:Number(v)):v;}));
  const st=$('rc-st').value,note=$('rc-note').value.trim(),lead=$('rc-lead').value.trim(),pg=$('rc-pg').value,ss=$('rc-ss').value;
  const sqUp={};
  if(a.surveyOn&&(a.surveyQ||[]).length){
    const nqs=a.surveyQ.map((q,i)=>{const el=$('rc-sq-'+i);const t=el?el.value.trim():sqText(q);return t===sqText(q)?q:Object.assign({},q,{q:t,edited:true});}).filter(q=>sqText(q));
    if(JSON.stringify(nqs)!==JSON.stringify(a.surveyQ))sqUp.survey_questions=nqs;}
  if($('rc-sqc')&&$('rc-sqc').checked!==a.sqConfirmed)sqUp.survey_q_confirmed=$('rc-sqc').checked;
  const r1=await sb.from('application_admin').upsert(adm);
  if(r1.error){toast(errMsg(r1.error,'기록을 저장하지 못했습니다.'));return;}
  if(st!==a.status||note!==a.adjustNote||lead!==a.leadItem||vid!==a.vendorId||pg!==a.progress||ss!==a.surveyStatus||Object.keys(sqUp).length){
    const r2=await sb.from('applications').update(Object.assign({status:st,adjust_note:note,lead_item:lead,vendor_id:vid,progress:pg,survey_status:ss},sqUp)).eq('id',a.id);
    if(r2.error){toast(errMsg(r2.error,'상태를 저장하지 못했습니다.'));return;}
  }
  toast('기록을 저장했습니다.');closeRecord();scheduleRefresh();
}

/* ---------- admin: 회원 관리 ---------- */
const ROLE_LABEL={member:'회원',admin:'관리자',vendor:'외주사'};
const MST_LABEL={active:'활성',suspended:'정지'};
const fmtDate=(iso)=>{if(!iso)return'-';const d=new Date(iso);return d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate());};
async function loadMembers(){
  const r=await sb.from('profiles').select('*').order('created_at',{ascending:false}).limit(5000);
  if(r.error){toast('회원 목록을 불러오지 못했습니다.');return;}
  S.mem.list=r.data;S.mem.loaded=true;await loadVendors();
  {const iv=await sb.from('admin_invites').select('*').order('created_at');S.invites=iv.error?[]:iv.data;}
  if(!S.customCos.length){const c=await sb.from('companies').select('name').limit(5000);if(!c.error)S.customCos=c.data.map(x=>x.name);}
  if(S.tab==='members'&&!S.memDrawer)renderMembers();
}
function memberRows(){
  const m=S.mem;const q=m.q.trim().toLowerCase();
  return m.list.filter(p=>{
    if(m.role!=='all'&&p.role!==m.role)return false;
    if(m.st!=='all'&&(p.status||'active')!==m.st)return false;
    if(q&&![p.login_id,p.name,p.company,p.email,p.dept].join(' ').toLowerCase().includes(q))return false;
    return true;
  });
}
function appCountOf(uid){let n=0;Object.values(S.apps).forEach(a=>{if(a.userId===uid)n++;});return n;}
function renderMembersShell(){
  const m=S.mem;
  let h='<div class="toolbar"><div><h1>회원 관리</h1><p class="sub">가입된 계정의 정보 · 권한 · 이용 상태를 관리합니다. 변경 내역은 계정별로 기록됩니다.</p></div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary sm" style="height:44px" data-act="newAdminInv">+ 관리자 초대</button><button type="button" class="btn sm" style="height:44px" data-act="newVendorAcc">+ 외주사 계정 생성</button><button type="button" class="btn" data-act="reloadMem">새로고침</button></div></div>';
  h+='<div class="summary" id="memSummary"></div>';
  h+='<div class="filters">'
   +'<div class="fld"><label for="mm-role">권한</label><select id="mm-role">'+[['all','전체 권한'],['member','회원'],['vendor','외주사'],['admin','관리자']].map(([v,l])=>'<option value="'+v+'"'+(m.role===v?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
   +'<div class="fld"><label for="mm-st">상태</label><select id="mm-st">'+[['all','전체 상태'],['active','활성'],['suspended','정지']].map(([v,l])=>'<option value="'+v+'"'+(m.st===v?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
   +'<div class="fld grow"><label for="mm-q">검색</label><input type="search" id="mm-q" placeholder="아이디 · 이름 · 회사 · 부서 · 이메일" value="'+esc(m.q)+'"></div>'
   +'</div><div id="members"></div>';
  $('main').innerHTML=h;
  if(!m.loaded){$('members').innerHTML='<div class="listbox"><div class="empty">회원 목록을 불러오는 중…</div></div>';loadMembers();}
  else renderMembers();
}
function renderMembers(){
  const el=$('members');if(!el)return;
  const all=S.mem.list;const sm=$('memSummary');
  if(sm){const c={total:all.length,admin:all.filter(p=>p.role==='admin').length,suspended:all.filter(p=>p.status==='suspended').length,custom:all.filter(p=>p.role==='vendor').length};
    sm.innerHTML=[['전체 회원',c.total,'p-req','회'],['관리자',c.admin,'p-ok','관'],['정지 계정',c.suspended,'p-adj','정'],['외주사 계정',c.custom,'p-rev','외']].map(([l,n,cls,ch])=>'<div class="sum"><span class="dot '+cls+'">'+ch+'</span><div><div class="l">'+l+'</div><div class="n">'+n+'<span style="font-size:12px;font-weight:400;color:var(--ink-3)"> 명</span></div></div></div>').join('');}
  const rows=memberRows();
  if(!rows.length){el.innerHTML='<div class="listbox"><div class="empty">조건에 맞는 회원이 없습니다.</div></div>';return;}
  let h='<div class="ledgerhead"><span><b>'+rows.length+'</b>명</span></div><div class="listbox"><table class="list"><thead><tr><th></th><th>아이디</th><th>이름</th><th>회사</th><th>부서</th><th>이메일</th><th>권한</th><th>상태</th><th>신청</th><th>가입일</th></tr></thead><tbody>';
  rows.forEach(p=>{
    const me=p.id===S.me.id;
    h+='<tr><td><button type="button" class="btn sm" data-mem="'+p.id+'">관리</button></td><td style="white-space:nowrap"><b>'+esc(p.login_id)+'</b>'+(me?' <span class="tag adm">나</span>':'')+'</td><td>'+esc(p.name)+'</td>'
     +'<td>'+esc(p.company)+(p.company_source==='custom'?' <span class="tag sympo">직접입력</span>':'')+'</td><td>'+esc(p.dept||'-')+'</td><td>'+esc(p.email||'-')+'</td>'
     +'<td><span class="stbadge '+(p.role==='admin'?'p-ok':p.role==='vendor'?'p-rev':'p-oth')+'" style="font-size:12px">'+ROLE_LABEL[p.role]+'</span></td>'
     +'<td><span class="stbadge '+(p.status==='suspended'?'p-adj':'p-req')+'" style="font-size:12px">'+MST_LABEL[p.status||'active']+'</span></td>'
     +'<td class="num">'+appCountOf(p.id)+'</td><td class="num">'+fmtDate(p.created_at)+'</td></tr>';
  });
  h+='</tbody></table></div>';
  if(S.invites&&S.invites.length){
    h+='<h2 style="font-size:16px;margin:24px 0 10px">관리자 초대 대기</h2><div class="listbox"><table class="list" style="min-width:520px"><thead><tr><th>메일</th><th>이름</th><th>초대일</th><th></th></tr></thead><tbody>'
     +S.invites.map(v=>'<tr><td><b>'+esc(v.email)+'</b></td><td>'+esc(v.name||'-')+'</td><td class="num">'+fmtDate(v.created_at)+'</td><td><button type="button" class="btn sm danger" data-delinv="'+esc(v.email)+'">취소</button></td></tr>').join('')+'</tbody></table></div>'
     +'<p style="font-size:12px;color:var(--ink-3);margin:6px 0 0">초대한 메일로 관리자 사이트에서 인증번호를 받아 처음 로그인하면 관리자 계정이 만들어지고 목록에서 사라집니다.</p>';
  }
  if(S.vendors.length){
    h+='<h2 style="font-size:16px;margin:24px 0 10px">외주사 목록</h2><div class="listbox"><table class="list" style="min-width:520px"><thead><tr><th>외주사</th><th>계정</th><th>배정 세미나</th><th>등록일</th></tr></thead><tbody>'
     +S.vendors.map(v=>'<tr><td><b>'+esc(v.name)+'</b></td><td class="num">'+S.mem.list.filter(p=>p.vendor_id===v.id).length+'</td><td class="num">'+Object.values(S.apps).filter(a=>a.vendorId===v.id).length+'</td><td class="num">'+fmtDate(v.created_at)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  el.innerHTML=h;
}
async function openMember(id){
  const p=S.mem.list.find(x=>x.id===id);if(!p)return;S.memDrawer=id;
  const me=id===S.me.id;
  const apps=Object.entries(S.apps).filter(([k,a])=>a.userId===id).sort((x,y)=>sortKey(x[0])<sortKey(y[0])?1:-1).slice(0,10);
  let h='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="md-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">회원 계정</div><div id="md-t" style="font-size:17px;font-weight:700">'+esc(p.login_id)+' · '+esc(p.name)+'</div><div style="font-size:13px;color:var(--ink-2)">가입 '+fmtDate(p.created_at)+(p.updated_at?' · 최근 변경 '+fmtDate(p.updated_at):'')+'</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  h+='<div class="sec"><h2>권한 · 이용 상태</h2>'
   +(me?'<div class="note info">본인 계정의 권한과 상태는 바꿀 수 없습니다. 다른 관리자에게 요청하세요.</div>':'')
   +'<div class="row2"><div class="fld"><label for="md-role">권한</label><select id="md-role"'+(me?' disabled':'')+'><option value="member"'+(p.role==='member'?' selected':'')+'>회원 — 신청 사이트 이용</option><option value="vendor"'+(p.role==='vendor'?' selected':'')+'>외주사 — 배정 세미나 조회만</option><option value="admin"'+(p.role==='admin'?' selected':'')+(p.login_id.includes('@')?'':' disabled')+'>관리자 — 관리자 사이트 이용'+(p.login_id.includes('@')?'':' (메일 로그인 계정만)')+'</option></select></div>'
   +'<div class="fld"><label for="md-st">상태</label><select id="md-st"'+(me?' disabled':'')+'><option value="active"'+((p.status||'active')==='active'?' selected':'')+'>활성</option><option value="suspended"'+(p.status==='suspended'?' selected':'')+'>정지 — 로그인 및 조회 차단</option></select></div></div>'
   +'<div class="fld"><label for="md-vendor">소속 외주사 (외주사 권한일 때)</label><select id="md-vendor"'+(me?' disabled':'')+'><option value="">선택</option>'+S.vendors.map(v=>'<option value="'+v.id+'"'+(v.id===p.vendor_id?' selected':'')+'>'+esc(v.name)+'</option>').join('')+'</select></div>'
   +'<span style="font-size:12px;color:var(--ink-3)">외주사로 바꾸면 세미나 신청이 막히고, 그 외주사에 배정된 세미나만 볼 수 있습니다. 관리자로 바꾸면 이 계정은 신청 사이트 대신 관리자 사이트에서 로그인하며, 모든 회사의 신청 상세와 정산 기록을 볼 수 있습니다.</span></div>';
  h+='<div class="sec"><h2>회원 정보</h2><div class="row2">'
   +'<div class="fld"><label for="md-name">이름</label><input id="md-name" value="'+esc(p.name)+'"></div>'
   +'<div class="fld"><label for="md-co">회사(소속)</label><input id="md-co" list="md-co-list" value="'+esc(p.company)+'"><datalist id="md-co-list">'+PHARMA.concat(S.customCos).map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist></div>'
   +'<div class="fld"><label for="md-dept">부서</label><input id="md-dept" value="'+esc(p.dept||'')+'"></div>'
   +'<div class="fld"><label for="md-mail">이메일</label><input id="md-mail" type="email" value="'+esc(p.email||'')+'"></div>'
   +'</div><span style="font-size:12px;color:var(--ink-3)">회사를 바꾸면 이 계정이 볼 수 있는 일정 범위도 바뀝니다. 이미 신청한 일정의 회사는 그대로 유지됩니다.</span></div>';
  h+='<div class="sec"><h2>최근 신청 ('+appCountOf(id)+'건)</h2>'+(apps.length?'<dl class="kv">'+apps.map(([k,a])=>'<div><dt>'+esc(ST[a.status].label)+'</dt><dd>'+esc(slotLabel(k))+' · '+esc(a.title)+'</dd></div>').join('')+'</dl>':'<span style="color:var(--ink-3);font-size:13px">신청 내역이 없습니다.</span>')+'</div>';
  h+='<div class="sec"><h2>변경 이력</h2><div id="md-logs" style="font-size:13px;color:var(--ink-3)">불러오는 중…</div></div>';
  h+='<div class="sec"><h2>비밀번호</h2><span style="font-size:13px;color:var(--ink-2)">비밀번호 초기화는 보안상 이 화면에서 하지 않습니다. Supabase 대시보드 → Authentication → Users 에서 해당 계정('+esc(p.login_id)+'@…)을 찾아 처리하세요.</span></div>';
  h+='<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="saveMem">변경 저장</button><button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('drawerHost').innerHTML=h;
  const r=await sb.from('account_logs').select('*').eq('target_id',id).order('created_at',{ascending:false}).limit(30);
  const el=$('md-logs');if(!el)return;
  if(r.error||!r.data.length){el.textContent=r.error?'이력을 불러오지 못했습니다.':'변경 이력이 없습니다.';return;}
  const who=(uid)=>{const x=S.mem.list.find(m=>m.id===uid);return x?x.login_id:'시스템';};
  const AL={role:'권한',status:'상태',company:'회사',profile:'정보'};
  el.innerHTML='<dl class="kv">'+r.data.map(l=>{const d=new Date(l.created_at);return '<div><dt>'+(d.getMonth()+1)+'.'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())+'</dt><dd>'+esc((AL[l.action]||l.action)+' · '+l.detail+' (처리: '+who(l.actor_id)+')')+'</dd></div>';}).join('')+'</dl>';
}
async function saveMember(){
  const id=S.memDrawer;const p=S.mem.list.find(x=>x.id===id);if(!p)return;
  const v=(i)=>($(i).value||'').trim();
  const patch={name:v('md-name'),company:v('md-co'),dept:v('md-dept'),email:v('md-mail')};
  if(id!==S.me.id){patch.role=$('md-role').value;patch.status=$('md-st').value;if(patch.role==='admin'&&!p.login_id.includes('@')){toast('관리자는 메일 로그인 계정만 지정할 수 있습니다. ‘+ 관리자 초대’를 이용하세요.');return;}
    if(patch.role==='vendor'){const vv=$('md-vendor').value;if(!vv){toast('외주사 권한에는 소속 외주사를 선택해야 합니다.');return;}patch.vendor_id=Number(vv);delete patch.company;}}
  if(!patch.name||!patch.company){toast('이름과 회사는 비워 둘 수 없습니다.');return;}
  const changed=Object.keys(patch).some(k=>(p[k]==null?'':p[k])!==patch[k]);
  if(!changed){closeRecord();return;}
  const r=await sb.from('profiles').update(patch).eq('id',id).select().single();
  if(r.error){toast(errMsg(r.error,'저장하지 못했습니다. 다시 시도하세요.'));return;}
  if(patch.role!=='vendor'&&patch.company&&!PHARMA.includes(patch.company)&&!S.customCos.includes(patch.company)){await sb.from('companies').insert({name:patch.company,added_by:S.me.id});S.customCos.push(patch.company);}
  const i=S.mem.list.findIndex(x=>x.id===id);S.mem.list[i]=r.data;
  toast((patch.role&&patch.role!==p.role)?'권한을 '+ROLE_LABEL[patch.role]+'(으)로 바꿨습니다.':'회원 정보를 저장했습니다.');
  closeRecord();
}

function genPassword(){const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';const a=new Uint32Array(12);crypto.getRandomValues(a);return Array.from(a,x=>c[x%c.length]).join('')+'!7';}
function openAdminInvite(){
  S.memDrawer='inv';
  $('drawerHost').innerHTML='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="ai-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">관리자 계정</div><div id="ai-t" style="font-size:17px;font-weight:700">관리자 초대</div><div style="font-size:13px;color:var(--ink-2)">관리자는 메일 주소 + '+OTP_LEN+'자리 인증번호로 로그인합니다.</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
   +'<div class="sec"><div class="fld"><label for="ai-mail">메일 주소 <span class="req-mark">*</span></label><input id="ai-mail" type="email" placeholder="name@mcircle.biz"></div>'
   +'<div class="fld"><label for="ai-name">이름</label><input id="ai-name"></div>'
   +'<div class="err" role="alert" id="ai-err" hidden></div>'
   +'<span style="font-size:12px;color:var(--ink-3)">초대 후 해당 메일 주인이 관리자 사이트에서 인증번호로 처음 로그인하면 관리자 계정이 만들어집니다. 회사 메일 주소는 개인정보이므로 사내 기준에 따라 등록하세요.</span></div>'
   +'<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="saveAdminInv">초대 등록</button><button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('ai-mail').focus();
}
async function saveAdminInvite(){
  const email=($('ai-mail').value||'').trim().toLowerCase(),name=($('ai-name').value||'').trim();
  const fail=m=>{const e=$('ai-err');e.textContent=m;e.hidden=false;};
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail('메일 주소를 정확히 입력하세요.');
  if(S.mem.list.some(p=>p.login_id===email))return fail('이미 관리자 계정이 있는 메일입니다.');
  const r=await sb.from('admin_invites').upsert({email,name,created_by:S.me.id});
  if(r.error)return fail(errMsg(r.error,'초대를 등록하지 못했습니다.'));
  toast('관리자 초대를 등록했습니다.');closeRecord();loadMembers();
}
function openVendorCreate(){
  S.memDrawer='new';
  let h='<div class="scrim" id="scrim"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="vc-t">'
   +'<div class="dh2"><div><div style="font-size:12px;color:var(--accent);font-weight:500">외주사 계정</div><div id="vc-t" style="font-size:17px;font-weight:700">외주사 계정 생성</div><div style="font-size:13px;color:var(--ink-2)">생성된 계정은 세미나를 신청할 수 없고, 배정된 세미나만 조회합니다.</div></div><button type="button" class="iconbtn" data-act="closeRec" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
   +'<form id="vcForm" novalidate><div class="sec"><h2>외주사</h2><div class="row2">'
   +'<div class="fld"><label for="vc-vendor">기존 외주사</label><select id="vc-vendor"><option value="">새 외주사 등록</option>'+S.vendors.map(v=>'<option value="'+v.id+'">'+esc(v.name)+'</option>').join('')+'</select></div>'
   +'<div class="fld"><label for="vc-vname">새 외주사 이름</label><input id="vc-vname" placeholder="예) OO미디어"></div></div></div>'
   +'<div class="sec"><h2>로그인 정보</h2><div class="row2">'
   +'<div class="fld"><label for="vc-id">아이디 <span class="req-mark">*</span></label><input id="vc-id" placeholder="영문 소문자·숫자 4~20자" autocomplete="off"></div>'
   +'<div class="fld"><label for="vc-pw">임시 비밀번호 <span class="req-mark">*</span></label><input id="vc-pw" autocomplete="off" value="'+esc(genPassword())+'"></div>'
   +'<div class="fld"><label for="vc-name">담당자 이름 <span class="req-mark">*</span></label><input id="vc-name"></div>'
   +'<div class="fld"><label for="vc-mail">이메일</label><input id="vc-mail" type="email"></div></div>'
   +'<span style="font-size:12px;color:var(--ink-3)">임시 비밀번호는 생성 후 한 번만 표시됩니다. 외주사 담당자에게 안전한 경로로 전달하세요.</span>'
   +'<div class="err" role="alert" id="vc-err" hidden></div></div></form>'
   +'<div class="sec" id="vc-done" hidden></div>'
   +'<div class="foot"><button type="button" class="btn primary" style="flex:1" data-act="createVendorAcc" id="vc-btn">계정 생성</button><button type="button" class="btn" data-act="closeRec">닫기</button></div></div></div>';
  $('drawerHost').innerHTML=h;$('vc-vendor').focus();
}
async function createVendorAccount(){
  const v=(i)=>($(i).value||'').trim();const err=(m)=>{const e=$('vc-err');e.textContent=m;e.hidden=false;$('vc-btn').disabled=false;};
  const id=v('vc-id').toLowerCase(),pw=$('vc-pw').value,name=v('vc-name'),mail=v('vc-mail');
  let vid=$('vc-vendor').value?Number($('vc-vendor').value):null;const vname=v('vc-vname');
  if(!vid&&vname.length<2)return err('기존 외주사를 고르거나 새 외주사 이름을 입력하세요.');
  if(!/^[a-z0-9]{4,20}$/.test(id))return err('아이디는 영문 소문자와 숫자 4~20자로 입력하세요.');
  if(pw.length<8)return err('임시 비밀번호는 8자 이상이어야 합니다.');
  if(!name)return err('담당자 이름을 입력하세요.');
  $('vc-btn').disabled=true;
  if(!vid){
    const ex=S.vendors.find(x=>x.name===vname);
    if(ex)vid=ex.id;else{const r=await sb.from('vendors').insert({name:vname}).select().single();if(r.error)return err(errMsg(r.error,'외주사를 등록하지 못했습니다.'));vid=r.data.id;S.vendors.push(r.data);}
  }
  const inv=await sb.from('vendor_invites').upsert({login_id:id,vendor_id:vid,name,email:mail,created_by:S.me.id,created_at:new Date().toISOString()});
  if(inv.error)return err(errMsg(inv.error,'계정 초대를 만들지 못했습니다.'));
  const tmp=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'dv-vendor-create'}});
  const r=await tmp.auth.signUp({email:idEmail(id),password:pw,options:{data:{login_id:id,name,company:vendorName(vid),company_source:'list',contact_email:mail}}});
  try{await tmp.auth.signOut();}catch(e){}
  if(r.error){await sb.from('vendor_invites').delete().eq('login_id',id);const m=r.error.message||'';return err(/already|registered|exists/i.test(m)?'이미 사용 중인 아이디입니다.':'계정을 만들지 못했습니다: '+m);}
  $('vcForm').hidden=true;$('vc-btn').hidden=true;
  const site=location.origin+location.pathname.replace(/admin\/?(index\.html)?$/,'');
  const d=$('vc-done');d.hidden=false;
  d.innerHTML='<h2>계정을 만들었습니다</h2><div class="note info" style="display:flex;flex-direction:column;gap:4px"><span>외주사: <b>'+esc(vendorName(vid))+'</b></span><span>로그인 주소: <b>'+esc(site)+'</b></span><span>아이디: <b>'+esc(id)+'</b></span><span>임시 비밀번호: <b>'+esc(pw)+'</b></span></div>'
   +'<button type="button" class="btn sm" data-act="copyVendorAcc" style="align-self:flex-start">로그인 정보 복사</button><span style="font-size:12px;color:var(--ink-3)">이 창을 닫으면 비밀번호를 다시 볼 수 없습니다.</span>';
  S.vcCopy='닥터빌 세미나 외주사 계정\n주소: '+site+'\n아이디: '+id+'\n임시 비밀번호: '+pw;
  toast('외주사 계정을 만들었습니다.');S.mem.loaded=false;loadMembers();
}

/* ---------- export ---------- */
function loadScript(src){return new Promise((res,rej)=>{if(document.querySelector('script[src="'+src+'"]'))return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}
function exportMatrix(){const rows=ledgerRows();return{head:COLS.map(c=>c[0]),body:rows.map(([k,a],i)=>COLS.map(([l,fn])=>fn(a,k,i)))};}
function fileStamp(){const al=S.al;if(al.scope==='month')return al.y+pad(al.m+1);if(al.scope==='range')return (al.from||'start').replace(/-/g,'')+'-'+(al.to||'end').replace(/-/g,'');return '전체';}
function saveFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
async function exportXlsx(){
  const m=exportMatrix();if(!m.body.length){toast('내보낼 신청이 없습니다.');return;}
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');}catch(e){toast('Excel 변환 도구를 불러오지 못했습니다.');return;}
  const XL=window.XLSX;const ws=XL.utils.aoa_to_sheet([m.head].concat(m.body));
  ws['!cols']=m.head.map(h=>({wch:WRAP.has(h)?36:(h.length<6?12:16)}));
  const wb=XL.utils.book_new();XL.utils.book_append_sheet(wb,ws,'신청현황');
  saveFile('닥터빌_세미나신청현황_'+fileStamp()+'.xlsx',new Blob([XL.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
async function backupAll(){
  toast('백업 파일을 만드는 중입니다…');
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');}catch(e){toast('Excel 변환 도구를 불러오지 못했습니다.');return;}
  const T=['applications','application_admin','application_history','profiles','vendors','platforms','slot_platforms','survey_bank','survey_clients','survey_bank_items','survey_sync_log','companies','categories','price_tiers','admin_invites','mail_outbox'];
  const XL=window.XLSX;const wb=XL.utils.book_new();const info=[['테이블','행 수']];
  for(const t of T){let rows=[],from=0;for(;;){const r=await sb.from(t).select('*').range(from,from+999);if(r.error){rows=null;break;}rows=rows.concat(r.data);if(r.data.length<1000)break;from+=1000;}
    if(!rows){info.push([t,'읽기 실패']);continue;}
    const flat=rows.map(o=>{const x={};Object.keys(o).forEach(k=>{const v=o[k];x[k]=v!==null&&typeof v==='object'?JSON.stringify(v):v;});return x;});
    XL.utils.book_append_sheet(wb,flat.length?XL.utils.json_to_sheet(flat):XL.utils.aoa_to_sheet([['(빈 테이블)']]),t.slice(0,31));info.push([t,rows.length]);}
  const d=new Date();const stamp=d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes());
  info.unshift(['닥터빌 세미나 전체 백업',stamp]);XL.utils.book_append_sheet(wb,XL.utils.aoa_to_sheet(info),'_백업정보');
  saveFile('닥터빌_세미나_백업_'+stamp+'.xlsx',new Blob([XL.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  toast('백업 파일을 저장했습니다.');
}
async function exportPdf(){
  const m=exportMatrix();if(!m.body.length){toast('내보낼 신청이 없습니다.');return;}
  toast('PDF를 만드는 중입니다…');
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');}catch(e){toast('PDF 변환 도구를 불러오지 못했습니다.');return;}
  const stage=$('pdfStage');
  stage.innerHTML='<h2>닥터빌 세미나 신청 현황</h2><p>'+esc(periodLabel())+' · '+m.body.length+'건 · 출력 '+todayStr+'</p><table><thead><tr>'+m.head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'
   +m.body.map(r=>'<tr>'+r.map((v,i)=>{const h=m.head[i];const isN=MONEY.has(h)||NUMS.has(h);return '<td class="'+(WRAP.has(h)?'w':'')+(isN?' n':'')+'">'+esc(isN&&typeof v==='number'?fmtN(v):v)+'</td>';}).join('')+'</tr>').join('')+'</tbody></table>';
  try{
    const canvas=await window.html2canvas(stage,{scale:2,backgroundColor:'#FFFFFF'});
    const pdf=new window.jspdf.jsPDF({orientation:'l',unit:'mm',format:'a3'});
    const pw=pdf.internal.pageSize.getWidth()-20,ph=pdf.internal.pageSize.getHeight()-20;
    const ratio=pw/canvas.width;const pagePx=Math.floor(ph/ratio);
    for(let y=0,p=0;y<canvas.height;y+=pagePx,p++){
      const c=document.createElement('canvas');c.width=canvas.width;c.height=Math.min(pagePx,canvas.height-y);
      c.getContext('2d').drawImage(canvas,0,y,canvas.width,c.height,0,0,canvas.width,c.height);
      if(p)pdf.addPage();pdf.addImage(c.toDataURL('image/jpeg',0.92),'JPEG',10,10,pw,c.height*ratio);
    }
    stage.innerHTML='';saveFile('닥터빌_세미나신청현황_'+fileStamp()+'.pdf',pdf.output('blob'));
  }catch(e){stage.innerHTML='';toast('PDF를 만들지 못했습니다.');}
}

/* ---------- notifications tab ---------- */
function renderNoti(){
  let h='<div class="toolbar"><div><h1>알림</h1><p class="sub">'+(isAdmin()?'신규 접수와 신청자의 신청 변경을 알려 드립니다.':'내 신청의 진행 상태가 바뀌면 알려 드립니다.')+'</p></div>'+(S.notis.some(n=>!n.read)?'<button type="button" class="btn" data-act="readAll">모두 읽음으로 표시</button>':'')+'</div>';
  const perm=canDesktop()?Notification.permission:'unsupported';
  h+='<div class="npref"><div style="display:flex;flex-direction:column;gap:2px"><b>알림 받는 방법</b><span style="font-size:12px;color:var(--ink-3)">사이트가 열려 있는 동안(다른 탭에 있어도) 알림을 받습니다. 설정은 이 브라우저에만 저장됩니다.</span></div>'
   +'<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><label class="chk"><input type="checkbox" id="np-pop"'+(S.pref.pop?' checked':'')+'>화면 팝업</label><label class="chk"><input type="checkbox" id="np-sound"'+(S.pref.sound?' checked':'')+'>알림음</label>'
   +(perm==='granted'?'<label class="chk"><input type="checkbox" id="np-desk"'+(S.pref.desktop?' checked':'')+'>윈도우 알림</label>':perm==='denied'?'<span style="font-size:12px;color:var(--ink-3)">윈도우 알림이 차단되어 있습니다. 주소창 왼쪽 자물쇠 → 알림 → 허용으로 바꿔 주세요.</span>':perm==='default'?'<button type="button" class="btn sm" data-act="askDesk">윈도우 알림 켜기</button>':'')
   +'<button type="button" class="btn sm" data-act="testNoti">알림 미리보기</button></div></div>';
  if(!S.notis.length)h+='<div class="noti"><div class="empty">새 알림이 없습니다.</div></div>';
  else h+='<div class="noti">'+S.notis.map(n=>{const d=new Date(n.at);return '<div class="it'+(n.read?'':' unread')+'">'+(n.kind?'<span class="kchip k-'+esc(n.kind)+'">'+esc(KIND[n.kind]||'')+'</span>':'')+'<div style="flex:1;min-width:0">'+esc(n.text)+'</div><time>'+(d.getMonth()+1)+'.'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())+'</time>'+(n.key?'<button type="button" class="btn sm" data-goto="'+esc(n.key)+'">보기</button>':'')+'</div>';}).join('')+'</div>';
  $('main').innerHTML=h;
}
function gotoSlot(k){const d=new Date(k.split('_')[0]+'T00:00:00');S.y=d.getFullYear();S.m=d.getMonth();S.tab='cal';renderTop();renderApp();if(S.apps[k]||S.locks.has(k))selectSlot(k);}

/* ---------- events ---------- */
document.addEventListener('click',async(e)=>{
  if(S.me)unlockAudio();
  if(e.target.id==='scrim'){closeRecord();return;}
  if(e.target.id==='pscrim'){closePanel();return;}
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tab){S.tab=t.dataset.tab;renderTop();renderApp();return;}
  if(t.dataset.key){selectSlot(t.dataset.key);return;}
  if(t.dataset.goto){gotoSlot(t.dataset.goto);return;}
  if(t.dataset.rec){openRecord(t.dataset.rec);return;}
  if(t.dataset.mem){openMember(t.dataset.mem);return;}
  if(t.dataset.vend){openVendor(Number(t.dataset.vend));return;}
  if(t.dataset.pf){openPlatform(Number(t.dataset.pf));return;}
  if(t.dataset.sqdel!=null&&S.form){S.form.surveyQ.splice(Number(t.dataset.sqdel),1);renderPanel();return;}
  if(t.dataset.sqprm!=null&&S.sqp){S.sqp.sel.splice(Number(t.dataset.sqprm),1);renderSqpList();return;}
  if(t.dataset.scsave!=null){saveSurveyClient(Number(t.dataset.scsave));return;}
  if(t.dataset.delinv){const r=await sb.from('admin_invites').delete().eq('email',t.dataset.delinv);if(r.error)toast('초대를 취소하지 못했습니다.');else{toast('초대를 취소했습니다.');loadMembers();}return;}
  if(t.dataset.co){S.su.coSel=t.dataset.co;S.su.coMode='search';renderCoPicker();return;}
  if(t.dataset.scope){S.al.scope=t.dataset.scope;renderLedgerShell();return;}
  if(t.dataset.filt){S.filt=t.dataset.filt;renderCal();const b=document.querySelector('[data-filt="'+t.dataset.filt+'"]');b&&b.focus();return;}
  if(t.dataset.sqg!=null&&S.sqp){S.sqp.g=t.dataset.sqg;renderSqpList();const b=document.querySelector('[data-sqg="'+t.dataset.sqg+'"]');b&&b.focus();return;}
  if(t.dataset.sgsave){saveSurveyGroup(t.dataset.sgsave);return;}
  if(t.dataset.step&&S.form){S.step=Number(t.dataset.step);S.maxStep=Math.max(S.maxStep||1,S.step);S.err='';renderPanel();const c=document.querySelector('.stp [aria-current]');c&&c.focus({preventScroll:true});return;}
  if(t.dataset.day&&S.form){const [ds,m,n]=S.sel.split('_');if(!moveTo(t.dataset.day,m,Number(n)>3))toast('그날은 신청할 수 있는 빈자리가 없습니다.');S.err='';renderPanel();const b=document.querySelector('[data-day="'+S.sel.slice(0,10)+'"]');b&&b.focus({preventScroll:true});return;}
  if(t.dataset.sw&&S.form){const [ds,m,n]=S.sel.split('_');const d=new Date(ds+'T00:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7)+Number(t.dataset.sw));let ok=false;for(let i=0;i<5&&!ok;i++){const x=new Date(d);x.setDate(d.getDate()+i);ok=moveTo(ymd(x),m,Number(n)>3);}if(!ok)toast('그 주에는 신청할 수 있는 날짜가 없습니다.');renderPanel();const b=document.querySelector('[data-sw="'+t.dataset.sw+'"]');b&&b.focus({preventScroll:true});return;}
  if(t.dataset.pick){const i=t.dataset.pick.indexOf(':');const f=t.dataset.pick.slice(0,i),v=t.dataset.pick.slice(i+1);
    if(f==='type'){setType(v);return;}
    if(f==='mv'||f==='pfm'){const [ds,m]=S.sel.split('_');const ok=f==='mv'?moveTo(ds,v,false):moveTo(ds,m,v==='ext');if(!ok)toast('선택한 시간대에 빈자리가 없습니다.');}
    else if(f==='survey'){S.form.survey=v;S.form.surveyOn=!!v;S.form.surveyQ=(S.form.surveyQ||[]).slice(0,SURVEY_Q[v]||0);}
    else S.form[f]=v;
    S.err='';renderPanel();const b=document.querySelector('[data-pick="'+t.dataset.pick.replace(/"/g,'\\"')+'"]');b&&b.focus({preventScroll:true});return;}
  if(t.dataset.cat){S.form.cat=t.dataset.cat;S.form.catNewKind='';renderCatPicker();return;}
  if(t.dataset.catkind){S.cat.kind=t.dataset.catkind;renderCatPicker();const q=$('cat-q')||$('cat-custom');q&&q.focus();return;}
  const a=t.dataset.act;if(!a)return;
  if(a==='goSignup'){S.err='';S.view='signup';renderSignup();}
  else if(a==='goLogin'){S.err='';S.view='login';renderLogin();}
  else if(a==='otpResend')sendOtp();
  else if(a==='pwLogin'){S.err='';S.pwMode=true;renderLogin();}
  else if(a==='otpLogin'){S.err='';S.pwMode=false;renderLogin();}
  else if(a==='otpBack'){S.err='';S.otp.step='email';renderAdminLogin();}
  else if(a==='logout')logout();
  else if(a==='coCustom'){S.su.coMode='custom';renderCoPicker();}
  else if(a==='coSearch'){S.su.coMode='search';renderCoPicker();}
  else if(a==='coCustomOk'){const v=($('su-co-custom').value||'').trim();if(v.length<2){toast('회사명을 2글자 이상 입력하세요.');return;}S.su.coSel=v;S.su.coMode=PHARMA.includes(v)?'search':'custom';renderCoPicker();}
  else if(a==='coChange'){S.su.coSel='';S.su.coMode='search';renderCoPicker();$('su-co-q')&&$('su-co-q').focus();}
  else if(a==='closePanel')closePanel();
  else if(a==='fnext')fNext();
  else if(a==='sheetImport')sheetImport();
  else if(a==='prevM'){S.m--;if(S.m<0){S.m=11;S.y--;}renderCal();}
  else if(a==='nextM'){S.m++;if(S.m>11){S.m=0;S.y++;}renderCal();}
  else if(a==='alPrev'){S.al.m--;if(S.al.m<0){S.al.m=11;S.al.y--;}renderLedgerShell();}
  else if(a==='alNext'){S.al.m++;if(S.al.m>11){S.al.m=0;S.al.y++;}renderLedgerShell();}
  else if(a==='catCustom'){S.cat.mode='custom';renderCatPicker();$('cat-custom')&&$('cat-custom').focus();}
  else if(a==='catSearch'){S.cat.mode='search';renderCatPicker();$('cat-q')&&$('cat-q').focus();}
  else if(a==='catCustomOk'){const v=($('cat-custom').value||'').trim();if(v.length<2){toast('카테고리를 2글자 이상 입력하세요.');return;}S.form.cat=v;S.form.catNewKind=catKind(v)?'':S.cat.kind;S.cat.mode='search';renderCatPicker();}
  else if(a==='catChange'){S.form.cat='';S.form.catNewKind='';S.cat.q='';S.cat.mode='search';renderCatPicker();$('cat-q')&&$('cat-q').focus();}
  else if(a==='addItem'){S.form.items.push('');renderPanel();const i=S.form.items.length-1;$('it-'+i)&&$('it-'+i).focus();}
  else if(a==='rmItem'){S.form.items.splice(Number(t.dataset.i),1);renderPanel();}
  else if(a==='addSpk'){S.form.speakers.push({spk:'',aff:'',topic:''});renderPanel();const i=S.form.speakers.length-1;$('sp-'+i)&&$('sp-'+i).focus();}
  else if(a==='rmSpk'){const i=Number(t.dataset.i),c=S.form.chair;S.form.speakers.splice(i,1);if(c.mode==='spk'){if(c.idx===i){c.mode='none';c.idx=-1;}else if(c.idx>i)c.idx--;}renderPanel();}
  else if(a==='edit'){const x=S.apps[S.sel];S.form=formFromApp(x);resetCatUI();S.editing=true;S.mode='form';S.err='';S.step=1;S.maxStep=3;renderPanel();}
  else if(a==='cancelEdit'){S.editing=false;S.mode='detail';S.err='';S.step=1;renderPanel();}
  else if(a==='askCancel'){S.confirmCancel=true;renderPanel();}
  else if(a==='noCancel'){S.confirmCancel=false;renderPanel();}
  else if(a==='doCancel')doCancel();
  else if(a==='admSave')adminSave();
  else if(a==='saveProg')saveProgress();
  else if(a==='histLoad')loadHistory();
  else if(a==='sqOpen')openSqp();
  else if(a==='sqpDone')sqpDone();
  else if(a==='sqpAdd')sqpAddCustom();
  else if(a==='syncNow')syncSurveyNow();
  else if(a==='scAdd')saveSurveyClient(null);
  else if(a==='backupAll')backupAll();
  else if(a==='newPf')openPlatform('new');
  else if(a==='savePf')savePlatform();
  else if(a==='saveSlotPf')saveSlotPlatforms();
  else if(a==='closeRec')closeRecord();
  else if(a==='saveRec')saveRecord();
  else if(a==='saveMem')saveMember();
  else if(a==='newVendorAcc')openVendorCreate();
  else if(a==='newVendor')openVendor('new');
  else if(a==='newAdminInv')openAdminInvite();
  else if(a==='saveAdminInv')saveAdminInvite();
  else if(a==='saveVendor')saveVendor();
  else if(a==='delVendor')delVendor();
  else if(a==='createVendorAcc')createVendorAccount();
  else if(a==='copyVendorAcc'){try{await navigator.clipboard.writeText(S.vcCopy||'');toast('복사했습니다.');}catch(err){toast('복사하지 못했습니다. 직접 선택해 복사하세요.');}}
  else if(a==='reloadMem')loadMembers();
  else if(a==='expXlsx')exportXlsx();
  else if(a==='expPdf')exportPdf();
  else if(a==='askDesk'){try{const p=await Notification.requestPermission();if(p==='granted'){S.pref.desktop=true;savePref();toast('윈도우 알림을 켰습니다.');}}catch(err){}renderNoti();}
  else if(a==='testNoti'){unlockAudio();alertNew({kind:isAdmin()?'new':'status',text:isAdmin()?'[미리보기] 회사명 · 11월 3일 점심 · 1번 슬롯 · 예시 행사명':'[미리보기] 신청 → 확정 · 11월 3일 점심 · 1번 슬롯 · 예시 행사명',key:''});}
  else if(a==='readAll'){await sb.from('notifications').update({read:true}).eq('user_id',S.me.id).eq('read',false);loadNotis();}
});
document.addEventListener('keydown',(e)=>{if(e.key!=='Escape')return;if(S.drawer||S.memDrawer)closeRecord();else if(S.sel&&$('panel'))closePanel();});
document.addEventListener('input',(e)=>{
  const t=e.target;
  if(t.id==='su-co-q'){S.su.coQ=t.value;renderCoResults();return;}
  if(t.id==='su-co-custom'){S.su.coQ=t.value;return;}
  if(t.id==='al-q'){S.al.q=t.value;renderLedger();return;}
  if(t.id==='mm-q'){S.mem.q=t.value;renderMembers();return;}
  if(t.id==='cat-q'){S.cat.q=t.value;renderCatResults();return;}
  if(t.id==='cat-custom'){S.cat.q=t.value;return;}
  if(!S.form)return;
  if(t.id==='f-type'){setType(t.value);return;}
  if(t.id==='f-chair'){setChair(t.value);return;}
  if(t.dataset.f){if(t.dataset.tm&&/^\d{4}$/.test(t.value)&&tm(t.value))t.value=tm(t.value);S.form[t.dataset.f]=t.value;t.classList.remove('bad-in');if(['type','mode','recruit'].includes(t.dataset.f)&&$('price'))$('price').innerHTML=priceHtml();
    if(t.dataset.f==='startTime'||t.dataset.f==='endTime'){syncTbar();if($('f-when'))$('f-when').textContent=whenText();}
    if((t.dataset.f==='startTime'||t.dataset.f==='rentalStart')&&$('rh'))$('rh').textContent=roomHint(S.form);}
  else if(t.dataset.sp){const i=Number(t.dataset.sp);S.form.speakers[i][t.dataset.spf]=t.value;if(t.dataset.spf==='spk'){const o=document.querySelector('#f-chair option[value="s'+i+'"]');if(o)o.textContent=chairOptLabel(S.form.speakers[i],i);}}
  else if(t.dataset.it){S.form.items[Number(t.dataset.it)]=t.value;}
  else if(t.id==='sqp-q'&&S.sqp){S.sqp.q=t.value;renderSqpList();}
  else if(t.dataset.ch){S.form.chair[t.dataset.ch]=t.value;}
});
function setType(v){const f=S.form;if(f.type===v)return;f.type=v;if(f.venue==='zoom')f.venue='';padSympo(f);S.err='';renderPanel();const b=document.querySelector('[data-pick="type:'+v+'"]');b&&b.focus({preventScroll:true});}
function setChair(v){const c=S.form.chair;if(v==='none'){c.mode='none';c.idx=-1;}else if(v==='sep'){c.mode='sep';c.idx=-1;}else{c.mode='spk';c.idx=Number(v.slice(1));}renderPanel();$('f-chair')&&$('f-chair').focus();}
document.addEventListener('keydown',(e)=>{
  if(e.key!=='Enter')return;const t=e.target;
  if(t.id==='cat-q'){e.preventDefault();const b=document.querySelector('#catResults button[data-cat]');if(b)b.click();}
  else if(t.id==='cat-custom'){e.preventDefault();const b=document.querySelector('[data-act="catCustomOk"]');b&&b.click();}
});
document.addEventListener('change',(e)=>{
  const t=e.target;
  if(t.id==='np-pop'){S.pref.pop=t.checked;savePref();return;}
  if(t.id==='np-sound'){S.pref.sound=t.checked;savePref();if(t.checked)chime();return;}
  if(t.id==='np-desk'){S.pref.desktop=t.checked;savePref();return;}
  if(t.id==='al-st'){S.al.st=t.value;renderLedger();return;}
  if(t.id==='mm-role'){S.mem.role=t.value;renderMembers();return;}
  if(t.id==='mm-st'){S.mem.st=t.value;renderMembers();return;}
  if(t.id==='al-from'){S.al.from=t.value;renderLedger();return;}
  if(t.id==='al-to'){S.al.to=t.value;renderLedger();return;}
  if(t.id==='f-type'){setType(t.value);return;}
  if(t.id==='f-chair'){setChair(t.value);return;}
  if(S.form&&t.dataset&&t.dataset.spf==='spk'&&t.dataset.sp!=null){autoSplitSpeaker(Number(t.dataset.sp),t.value);return;}
  if(S.form&&t.id==='ch-spk'){const p=parsePerson(t.value);if(p.aff){S.form.chair.spk=p.spk;S.form.chair.aff=p.aff;renderPanel();}return;}
  if(t.id==='f-onsite'){const f=S.form;f.onsite=t.checked;if(!f.onsite&&f.type==='라이브세미나')f.venue='zoom';else if(f.onsite&&f.venue==='zoom')f.venue='';renderPanel();return;}
  if(t.id==='f-rebro'){S.form.rebroadcast=t.checked;return;}
  if(t.id==='f-pf'){S.form.platformId=t.value===''?null:Number(t.value);renderPanel();return;}
  if(t.id==='sqp-g'&&S.sqp){S.sqp.g=t.value;renderSqpList();return;}
  if(t.dataset&&t.dataset.sqpick!=null&&S.sqp){sqpToggle(t.dataset.sqpick,t.checked,t);return;}
  if(t.id==='f-survey'){S.form.surveyOn=t.checked;if(!t.checked)S.form.survey='';renderPanel();}
  else if(t.dataset&&t.dataset.f&&S.form){let v=t.value;if(t.dataset.tm&&tm(v)){v=tm(v);t.value=v;}S.form[t.dataset.f]=v;if($('price'))$('price').innerHTML=priceHtml();}
});
document.addEventListener('submit',(e)=>{
  e.preventDefault();
  if(e.target.id==='loginForm')doLogin($('li-id').value,$('li-pw').value);
  else if(e.target.id==='otpForm'){if(S.otp&&S.otp.step==='code')verifyOtp();else sendOtp();}
  else if(e.target.id==='signupForm')doSignup();
  else if(e.target.id==='appForm'){if(S.step<3)fNext();else submitForm();}
});

/* ---------- boot ---------- */
(async()=>{
  renderTop();
  const ok=CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&!/YOUR-/.test(CFG.SUPABASE_URL+CFG.SUPABASE_ANON_KEY);
  if(!ok||!window.supabase){$('main').innerHTML='<div class="auth"><div class="card"><h1>연결 설정이 필요합니다</h1><p style="margin:0;color:var(--ink-2)">assets/config.js 에 Supabase 프로젝트 주소(SUPABASE_URL)와 공개 키(SUPABASE_ANON_KEY)를 입력하세요. 자세한 방법은 README를 참고하세요.</p></div></div>';return;}
  /* [통합 업무 포털] 포털(doctorville.github.io/portal)에서 넘어온 1회용 로그인 토큰(#portal_th=…)으로 관리자 자동 로그인.
     토큰은 주소에서 바로 지우고, 포털을 거치지 않으면 기존 메일 인증 로그인 그대로 */
  const pm=/(?:^#|&)portal_th=([^&]+)/.exec(location.hash||'');
  if(pm)history.replaceState(null,'',location.pathname+location.search);
  sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  if(pm){
    try{await sb.auth.signOut({scope:'local'})}catch(e){}
    const v=await sb.auth.verifyOtp({token_hash:decodeURIComponent(pm[1]),type:'magiclink'});
    if(v.error)S.err='업무 포털 자동 로그인에 실패했습니다. 메일 인증으로 로그인하세요.';
  }
  const {data}=await sb.auth.getSession();
  if(data&&data.session&&data.session.user){await enter(data.session.user);return;}
  renderLogin();
})();
})();
