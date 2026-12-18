export function playerCommands(world, scenario, {projectLegacy=true}={}) {
    const id = 'player';
    function get(type) {
        return world.get(id,type);
    }
    return {
        get,
        setHealth(maxHp) {
            if (!Number.isSafeInteger(maxHp) || maxHp < 1) {
                throw Error('Health must be a positive integer');
            }
            world.set(id,'health',{...get('health'),hp:maxHp,maxHp});
            if (projectLegacy) scenario.hp = maxHp;
        },
        setAttack(power) {
            if (!Number.isSafeInteger(power) || power < 1) {
                throw Error('Attack must be a positive integer');
            }
            world.set(id,'attack',{...get('attack'),power});
            if (projectLegacy) scenario.attack = power;
        },
        setSpeed(speed) {
            if (!Number.isFinite(speed) || speed <= 0) {
                throw Error('Speed must be positive');
            }
            world.set(id,'locomotion',{...get('locomotion'),speed});
            if (projectLegacy) scenario.moveSpeed = speed;
        },
        setItem(item,count) {
            if (!Object.hasOwn(scenario.items,item) ||
                !Number.isSafeInteger(count) || count < 0) {
                throw Error('Invalid starting inventory entry');
            }
            const bag = {...get('inventory').bag};
            if (count === 0) {
                delete bag[item];
            } else {
                bag[item] = count;
            }
            world.set(id,'inventory',{...get('inventory'),bag});
            if (projectLegacy) scenario.bag = {...bag};
        }
    };
}
