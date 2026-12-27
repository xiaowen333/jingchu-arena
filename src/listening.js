// Stable ids live in the save. A speaker's audio, transcript and lesson stay
// in the learning edition. Every listening turn has a normal question drawn
// in parallel, so switching versions or requesting a text question is safe.
export const AT_MIC={
  黄鹤楼:['simenkou','wuchang','summer'],
  东湖:['lotus','summer','wuchang'],
  江汉路:['date','wedding','accent','hometown'],
  武汉大学:['wuchang','fiction','wuhanese'],
  汉绣坊:['grandma','wedding','hometown'],
  汉剧院:['date','radio','grandma'],
  古琴台:['wuhanese','accent','neighbors'],
  热干面:['clay','stew','noodles','kitchen','date'],
  小龙虾:['lotus','kitchen','stew','clay']
};
const known=new Set(Object.values(AT_MIC).flat());
export function legalHearings(values){
  return values===undefined||Array.isArray(values)&&values.length<=known.size&&
    new Set(values).size===values.length&&values.every(id=>known.has(id));
}
export function assignHearing(s,place){
  if(!['visit','quiz'].includes(s.offer?.kind)||s.players[s.turn].bot)return;
  const id=AT_MIC[place]?.find(id=>!s.heard?.includes(id));
  if(id)s.offer.tale=id;
}
export function legalHearing(s,place){
  const {kind,tale}=s.offer;
  if(tale===undefined)return true;
  if(s.players[s.turn].bot||!AT_MIC[place]?.includes(tale))return false;
  if(kind==='visit'||kind==='quiz')return !s.heard?.includes(tale);
  if(kind==='story'||kind==='answer')return s.heard?.[s.heard.length-1]===tale;
  return false;
}
