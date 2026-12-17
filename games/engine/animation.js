// Frame rectangles are data; the clock is elapsed seconds, independent of frame rate.
export function animationFrame(clip,seconds){if(!clip?.frames?.length)return null;return clip.frames[Math.floor(Math.max(0,seconds)*(clip.fps||1))%clip.frames.length];}
export function drawAnimatedSprite(ctx,clip,images,x,y,seconds,scale=1){const rect=animationFrame(clip,seconds),img=images[clip?.image];if(!rect||!img?.complete||!img.naturalWidth)return false;const [w,h]=clip.drawSize||rect.slice(2);ctx.drawImage(img,...rect,Math.round(x-w*scale/2),Math.round(y-h*scale),w*scale,h*scale);return true;}
