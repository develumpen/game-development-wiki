import {createElement} from './ui.js';
// A missing sprite is represented explicitly, never by unrelated artwork.
export function createResourcePreview({images,base}) {
    const cache = new Map();
    return function preview(parent,spec) {
        const frame = createElement('div',parent,undefined,'resource-preview');
        if (!spec?.rect || !images[spec.image]) {
            const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
            svg.setAttribute('viewBox','0 0 24 24');
            svg.setAttribute('aria-hidden','true');
            const path = document.createElementNS(svg.namespaceURI,'path');
            path.setAttribute('d','M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10');
            path.setAttribute('fill','none');
            path.setAttribute('stroke','currentColor');
            path.setAttribute('stroke-width','1.5');
            svg.append(path);
            frame.append(svg);
            frame.title = 'No assigned sprite';
            return frame;
        }
        const canvas = createElement('canvas',frame);
        canvas.width = canvas.height = 64;
        const url = new URL(images[spec.image],base).href;
        if (!cache.has(url)) {
            const image = new Image();
            image.src = url;
            cache.set(url,image.decode().then(()=>image));
        }
        cache.get(url).then(image=>{
            const [x,y,w,h] = spec.rect;
            const scale = Math.max(1,Math.floor(64/Math.max(w,h)));
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            if (spec.flipX) {
                ctx.translate(64,0);
                ctx.scale(-1,1);
            }
            ctx.drawImage(image,x,y,w,h,Math.floor((64-w*scale)/2),Math.floor((64-h*scale)/2),w*scale,h*scale);
        }).catch(()=>{frame.title='Sprite unavailable';});
        return frame;
    };
}
