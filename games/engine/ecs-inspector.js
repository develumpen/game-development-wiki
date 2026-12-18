// Inspect live component data without modifying the simulation.
export function createEcsInspector(container) {
    const panel = document.createElement('section');
    panel.hidden = true;
    panel.className = 'cw-debug-settings';
    const heading = document.createElement('h3');
    heading.textContent = 'ECS inspector';
    const select = document.createElement('select');
    select.setAttribute('aria-label','Inspect entity');
    const output = document.createElement('pre');
    output.style.whiteSpace = 'pre-wrap';
    output.style.overflowWrap = 'anywhere';
    panel.append(heading,select,output);
    container.append(panel);
    let previousWorld;
    let previousIds = '';
    let previousEntities = [];
    let lastUpdate = -Infinity;

    function update(world, enabled, now) {
        panel.hidden = !enabled;
        if (!enabled) {
            lastUpdate = -Infinity;
            return;
        }
        if (world === previousWorld && now - lastUpdate < 200) {
            return;
        }
        lastUpdate = now;
        const ids = [...world.query()];
        const signature = JSON.stringify(ids.map(String));
        if (world !== previousWorld || signature !== previousIds) {
            const selected = previousEntities[Number(select.value)];
            select.replaceChildren();
            ids.forEach((id,index) => {
                const option = document.createElement('option');
                option.value = String(index);
                option.textContent = String(id);
                select.append(option);
            });
            if (ids.includes(selected)) {
                select.value = String(ids.indexOf(selected));
            }
            previousEntities = ids;
            previousWorld = world;
            previousIds = signature;
        }
        const id = ids[Number(select.value)];
        const components = id === undefined ? {} : Object.fromEntries(
            world.componentTypes(id).map(type => [type,world.get(id,type)]));
        heading.textContent = 'ECS inspector · ' + ids.length + ' entities';
        output.textContent = JSON.stringify(components,null,2);
    }

    return {update,destroy:()=>panel.remove()};
}
