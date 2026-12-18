import {createElement as el,createButton as button} from './ui.js';
// Generic master/detail view; resource adapters supply all domain knowledge.
export function resourceBrowser({parent,records,selection,preview,edit,commands,onError}) {
    const layout = el('section',parent,undefined,'resource-workspace');
    const browser = el('div',layout,undefined,'resource-browser');
    const inspector = el('aside',layout,undefined,'resource-inspector');
    if(commands) button(browser,'New resource',commands.create,onError);
    const search = el('input',browser);
    search.type = 'search';
    search.placeholder = 'Search resources…';
    search.setAttribute('aria-label','Search resources');
    search.value = selection.query || '';
    const count = el('p',browser,undefined,'map-muted');
    const grid = el('div',browser,undefined,'resource-grid');
    function showInspector(record) {
        inspector.replaceChildren();
        if (!record) {
            el('p',inspector,'Select a resource to inspect its properties.');
            return;
        }
        const header = el('div',inspector,undefined,'resource-heading');
        preview(header,record.preview);
        const title = el('div',header);
        el('h3',title,record.title);
        el('p',title,record.description,'map-muted');
        el('code',title,record.id);
        if(commands){
            const actions=el('div',inspector,undefined,'editor-bar');
            button(actions,'Duplicate',()=>commands.duplicate(record),onError);
            button(actions,'Delete',()=>{if(confirm('Delete '+record.title+'?'))commands.remove(record);},onError);
        }
        edit(inspector,record);
    }
    function render() {
        grid.replaceChildren();
        const query = search.value.trim().toLowerCase();
        const matches = records.filter(r=>[r.id,r.title,r.description].some(v=>String(v).toLowerCase().includes(query)));
        count.textContent = matches.length + ' of ' + records.length + ' resources';
        const selected = matches.find(r=>r.id===selection.id) || matches[0];
        selection.id = selected?.id;
        for (const record of matches) {
            const card = el('button',grid,undefined,'resource-card');
            card.type = 'button';
            card.setAttribute('aria-pressed',String(record===selected));
            preview(card,record.preview);
            el('strong',card,record.title);
            el('span',card,record.description,'resource-description');
            card.onclick = ()=>{
                selection.id = record.id;
                render();
                if (matchMedia('(max-width: 650px)').matches) inspector.scrollIntoView({block:'start'});
            };
        }
        if (!matches.length) el('p',grid,'No matching resources.');
        showInspector(selected);
    }
    search.oninput = ()=>{selection.query=search.value;render();};
    render();
}
