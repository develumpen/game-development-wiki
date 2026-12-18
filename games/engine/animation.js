// Frame rectangles are data; the clock is elapsed seconds, independent of frame rate.
export function animationFrame(clip,seconds){if(!clip?.frames?.length)return null;return clip.frames[Math.floor(Math.max(0,seconds)*(clip.fps||1))%clip.frames.length];}
export function drawAnimatedSprite(ctx,clip,images,x,y,seconds,scale=1){
 const rect=animationFrame(clip,seconds),img=images[clip?.image];if(!rect||!img?.complete||!img.naturalWidth)return false;
 const [w,h]=clip.drawSize||rect.slice(2),[ax,ay]=clip.anchor||[w/2,h];
 if(clip.flipX){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(-1,1);ctx.drawImage(img,...rect,Math.round(-ax*scale),Math.round(-ay*scale),w*scale,h*scale);ctx.restore();}
 else ctx.drawImage(img,...rect,Math.round(x-ax*scale),Math.round(y-ay*scale),w*scale,h*scale);
 return true;
}
