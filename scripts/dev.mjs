import {spawn} from 'node:child_process';
const exe=process.execPath;
const backend=spawn(exe,['--import','tsx','server/src/index.ts'],{stdio:'inherit'});
const frontend=spawn(exe,['node_modules/vite/bin/vite.js','--config','website/vite.config.ts'],{stdio:'inherit'});
function stop(){backend.kill();frontend.kill();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);backend.on('exit',()=>{frontend.kill();});frontend.on('exit',()=>{backend.kill();});
