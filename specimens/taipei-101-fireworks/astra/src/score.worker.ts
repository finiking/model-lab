import {renderScore} from './score'
self.onmessage=({data:rate}:MessageEvent<number>)=>{
 for(let mood=0;mood<3;mood++){
  const channels=renderScore(rate,mood)
  self.postMessage({mood,channels},{transfer:channels.map(channel=>channel.buffer)})
 }
}
