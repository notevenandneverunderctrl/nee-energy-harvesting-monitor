import {Simulator} from './engine';
const sim=new Simulator(m=>process.stdout.write(JSON.stringify(m)+'\n'));sim.auto=true;sim.announce();setInterval(()=>sim.tick(5),5);
