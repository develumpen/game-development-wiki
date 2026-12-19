import {encodeProject,decodeProject} from './project-ecs.js';
import {compileNativeProject} from './project.js';

export const cartridgeKey = 'game-development-wiki:cartridges:v1';

export function createCartridgeStore(storage) {
    const backend = () => storage ?? globalThis.localStorage;
    function list() {
        const records = JSON.parse(backend().getItem(cartridgeKey) || '[]');
        if (!Array.isArray(records)) {
            throw Error('Invalid cartridge storage');
        }
        return records;
    }
    function save(project,version,{replace=false}={}) {
        project = project.version === 2 ? structuredClone(project) : encodeProject(project);
        version = version.trim();
        if (!version || version.length > 64) {
            throw Error('Enter a version name (1–64 characters)');
        }
        compileNativeProject(project);
        const records = list();
        const index = records.findIndex(record=>record.id===project.id && record.version===version);
        if (index !== -1 && !replace) {
            throw Error('Version already exists');
        }
        const record = {id:project.id,version,title:project.scenario.title,project};
        if (index === -1) {
            records.push(record);
        } else {
            records[index] = record;
        }
        backend().setItem(cartridgeKey,JSON.stringify(records));
        return record;
    }
    function loadNative(id,version) {
        const record = list().find(entry=>entry.id===id && entry.version===version);
        if (!record) {
            throw Error('Cartridge version unavailable');
        }
        const project = record.project.version === 2 ? record.project : encodeProject(record.project);
        compileNativeProject(project);
        return project;
    }
    function load(id,version) {
        return decodeProject(loadNative(id,version));
    }
    function remove(id,version) {
        const records = list();
        const remaining = records.filter(record=>record.id!==id || record.version!==version);
        if (remaining.length === records.length) {
            throw Error('Cartridge version unavailable');
        }
        backend().setItem(cartridgeKey,JSON.stringify(remaining));
    }
    return {list,save,load,loadNative,remove};
}
