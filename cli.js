const tor=require('./tor');
const [group,cmd]=process.argv.slice(2);
if(group==='tor'&&['get','start','stop','status'].includes(cmd))tor[cmd]().then(console.log).catch(e=>{console.error(e.message);process.exitCode=1});
else console.log('cloak\ncloak tor get|start|stop|status');
