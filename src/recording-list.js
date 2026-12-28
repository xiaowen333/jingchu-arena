import {QUIZ} from './data.js';
import {cardKeys,take} from './quiz-dub.js';
import {words} from './voices-in-quiz.js';

// Keep only the unresolved positions of the published game. Personal clips
// are checked at the time the user selects or saves the take.
export function remainingCards(native=words){
  return cardKeys.flatMap((keys,q)=>{
    const slots=keys.flatMap((key,i)=>!take(key)&&!native[key]?[{
      key,index:i,label:['题干','选项一','选项二','选项三','讲解'][i],text:QUIZ[q][i]
    }]:[]);
    return slots.length?[{n:q+1,title:QUIZ[q][0],slots}]:[];
  });
}
