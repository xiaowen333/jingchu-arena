// Scenes are artistic sound cues, keyed by the place rather than the tile
// number, since the short and long routes visit sites in different orders.
import {HEARING} from './curriculum.js';
const sample=(title,...sequence)=>({title,sequence});
const exhibit=(title,id)=>sample(title,...HEARING[id].sequence);
export const PLACE_SOUNDS={
  黄鹤楼:exhibit('飞檐风铃',248),
  东湖:sample('湖边春鸟',['birds',0,1.14],['water',1.02,.85]),
  江汉路:exhibit('面窝下锅',247),
  武汉大学:sample('珞珈晨鸟',['birds',0,.91],['rustle',1.36,.86]),
  汉绣坊:sample('裁线展绸',['snip',0,1.04],['rustle',1.6,.91]),
  汉剧院:exhibit('戏台锣鼓',246),
  古琴台:exhibit('高山流水',243),
  赤壁古战场:sample('江面鼓声',['drum',0,.84],['drum',.54,.89],['water',.88,.78]),
  沔阳剪纸:sample('展开纸花',['rustle',0,1.1],['rustle',.96,.78]),
  陆羽故园:exhibit('斟茶落盏',245),
  潜江皮影:sample('幕前开锣',['wood',0,1.15],['opera',.63,1.08]),
  荆州古城:sample('城门回响',['stone',0,.9],['steel',2.79,.9]),
  楚漆坊:exhibit('漆盒与剑',249),
  屈原祠:exhibit('鼓声催桨',242),
  三峡大坝:sample('水流奔涌',['stream',0,.78]),
  清江画廊:sample('泛舟清江',['water',0,.92],['birds',.27,.98],['water',1.89,1.12]),
  土家织锦:exhibit('梭子穿行',244),
  恩施峡谷:sample('峡谷涧水',['stream',0,1.18],['birds',.1,.83]),
  腾龙洞:sample('溶洞滴水',['cave',0,.83],['cave',1.46,1.06],['cave',2.48,.68]),
  神农架:sample('林间鸟鸣',['birds',0,1]),
  大九湖:sample('湿地水声',['birds',0,1.27],['cave',.54,1.1],['water',2.19,.95]),
  武当山:sample('山间檐铃',['bells',0,.89],['birds',.96,.95]),
  丹江口:sample('碧水荡漾',['water',0,.78],['water',1.8,1]),
  襄阳古城:sample('汉水城楼',['stone',0,.78],['bells',1.45,.8]),
  古隆中:sample('草庐琴音',['birds',0,1.12],['qin',.65,1.05]),
  楚简馆:sample('竹简展开',['bamboo',0,.93]),
  随州编钟:exhibit('一钟双音',241),
  双峰山:sample('山泉鸟语',['birds',0,1.05],['stream',.27,1.16]),
  黄梅戏:sample('戏曲开场',['opera',0,.89]),
  东坡赤壁:sample('江边展卷',['rustle',0,.8],['water',1.08,.79]),
  鄂州铜镜:sample('金属轻响',['ore',0,1.14]),
  矿山公园:sample('矿石轻落',['ore',0,.69],['stone',.43,.98])
};

