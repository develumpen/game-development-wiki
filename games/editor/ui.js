// Shared DOM primitives. Icons are original, inline SVG paths.
const icons = {
    Maps:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
    Tilesets:'M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z',
    Brush:'M14 6l4-4 4 4-12 12-4-4z M6 14c-5 0-2 5-5 7 6 1 9-1 9-3',
    Erase:'M3 14L14 3l7 7-11 11H9z M9 8l7 7 M10 21h12',
    Fill:'M4 11l8-8 8 8-8 8z M4 11h16 M21 15l2 4',
    Rectangle:'M3 5h18v14H3z',
    'Pick tile':'M5 19l3-7 9-9 4 4-9 9z M13 7l4 4',
    Inspect:'M15 15l6 6 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
    Pan:'M12 2v20 M2 12h20 M8 6l4-4 4 4 M8 18l4 4 4-4 M6 8l-4 4 4 4 M18 8l4 4-4 4',
    'Move collision':'M3 3h7v7H3z M14 14h7v7h-7z M12 5h7v7 M15 8l4 4 3-4',
    Undo:'M3 10l5-5 M3 10l5 5 M3 10h11a6 6 0 0 1 0 12',
    Redo:'M21 10l-5-5 M21 10l-5 5 M21 10H10a6 6 0 0 0 0 12',
    Grid:'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
    Expand:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
    Fit:'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M8 8h8v8H8z',
    Save:'M4 3h13l4 4v14H3V3z M7 3v7h10V3 M7 21v-7h10v7',
    Export:'M12 3v12 M7 10l5 5 5-5 M3 15v6h18v-6',
    Validate:'M3 12l6 6L21 5',
    Add:'M12 4v16 M4 12h16',
    Delete:'M3 6h18 M8 6V3h8v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    Layers:'M12 3l10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    Player:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-3c0-6 16-6 16 0v3',
    Characters:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-3c0-6 14-6 14 0v3 M16 4a4 4 0 0 1 0 7 M18 14c3 1 4 2 4 5v2',
    Items:'M3 8h18v13H3z M8 8V3h8v5 M3 13h18',
    Enemies:'M4 9l4-5 4 3 4-3 4 5v11H4z M8 13h1 M15 13h1 M9 17h6',
    Quests:'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
    Presentation:'M3 4h18v16H3z M3 17l6-6 4 4 4-5 4 4',
    Animations:'M4 3h16v18H4z M9 7l7 5-7 5z',
    'Full project':'M8 3H5v18h3 M16 3h3v18h-3 M10 9l-2 3 2 3 M14 9l2 3-2 3',
    Close:'M5 5l14 14 M19 5L5 19',
    Minus:'M5 12h14',
    Plus:'M5 12h14 M12 5v14'
};
function iconKey(label) {
    const clean = label.replace(/^[^a-zA-Z]+/, '');
    if (label === '−') return 'Minus';
    if (label === '+') return 'Plus';
    if (icons[clean]) return clean;
    const aliases = [['Export','Export'],['Save','Save'],['Update','Save'],['Delete','Delete'],['Remove','Delete'],['Clear','Erase'],['New','Add'],['Add','Add'],['Reset','Undo'],['Resize','Expand'],['Player','Player'],['Exit expanded','Expand'],['Blocked','Rectangle'],['Walkable','Validate']];
    return aliases.find(([prefix]) => clean.startsWith(prefix))?.[1] || (['Base terrain','Background','Objects','Foreground','Collision','Events'].includes(clean) ? 'Layers' : null);
}
export function decorateButton(button, label) {
    const key = iconKey(label);
    if (!key) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','1.7');
    svg.setAttribute('stroke-linecap','round');
    svg.setAttribute('stroke-linejoin','round');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d',icons[key]);
    svg.append(path);
    const caption = document.createElement('span');
    caption.className = 'editor-button-label';
    caption.textContent = label;
    button.replaceChildren(svg,caption);
    button.setAttribute('aria-label',label);
    button.title ||= label;
}
export function createElement(tag, parent, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
}
export function createButton(parent,label,action,onError) {
    const button = createElement('button',parent,label);
    button.type = 'button';
    decorateButton(button,label);
    button.addEventListener('click',() => {
        try {
            const result = action();
            if (result?.catch) result.catch(onError);
        } catch (error) {
            if (onError) onError(error);
            else throw error;
        }
    });
    return button;
}
