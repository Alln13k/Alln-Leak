// One-time migration of the existing dedicated branches; no checkout mutation.
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,readdirSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const branch=process.argv[2];
if(!['bot','web'].includes(branch))throw Error('Use bot or web.');
const directory=mkdtempSync(join(tmpdir(),'alln-flatten-'));
const env={...process.env,GIT_INDEX_FILE:join(directory,'index')};
const git=(args,input)=>execFileSync('git',args,{env,encoding:'utf8',input}).trim();
try{
 const old=git(['rev-parse',branch]);
 const entries=git(['ls-tree','-rz',old]).split('\0').filter(Boolean).map(line=>{
  const [header,path]=line.split('\t');const [mode,,hash]=header.split(' ');return {mode,path,hash};
 });
 if(!entries.some(entry=>entry.path===`${branch}/package.json`))throw Error('Already migrated or unexpected tree.');
 git(['read-tree','--empty']);
 const putHash=(path,mode,hash)=>git(['update-index','--add','--cacheinfo',mode,hash,path]);
 const put=(path,text)=>putHash(path,'100644',git(['hash-object','-w','--stdin'],text));
 const get=(path)=>execFileSync('git',['show',`${old}:${path}`],{encoding:'utf8'});
 for(const {mode,path,hash}of entries){
  if(path.startsWith(`${branch}/`))putHash(path.slice(branch.length+1),mode,hash);
  else if(path.startsWith('docs/')){
   if(path.endsWith('.md'))put(path,get(path).replaceAll(`${branch}/`,''));
   else putHash(path,mode,hash);
  }
 }
 put('README.md',readFileSync(`docs/branches/${branch}-README.md`));
 put('.gitignore',readFileSync('.gitignore','utf8')+'\n# Branch-root output\ndist/\n');
 const pkg=JSON.parse(get(`${branch}/package.json`));
 pkg.scripts.test=`node --test tests/*.test.js`;
 put('package.json',JSON.stringify(pkg,null,2)+'\n');
 put('.github/workflows/ci.yml',`name: Verify ${branch}\non: [push, pull_request]\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n${branch==='bot'?'          cache: npm\n          cache-dependency-path: package-lock.json\n      - run: npm ci\n':''}      - run: npm test\n      - run: npm run ${branch==='bot'?'check':'build'}\n`);
 if(branch==='bot'){
  put('vercel.json',JSON.stringify({git:{deploymentEnabled:false}})+'\n');
  put('docs/ORACLE.md',readFileSync('docs/ORACLE.md'));
 }else{
  put('docs/VERCEL.md',readFileSync('docs/VERCEL.md'));
  put('.vercelignore','node_modules/\ndist/\n.env*\n.git/\n.github/\ntests/\ndocs/\ntmp/\nREADME.md\n');
 }
 const tree=git(['write-tree']);
 const sha=git(['commit-tree',tree,'-p',old],`Move ${branch} application to branch root and update documentation\n`);
 git(['update-ref',`refs/heads/${branch}`,sha,old]);
 console.log(`${branch}: ${sha}`);
}finally{
 // Only unlink known index files inside the directory created above; no recursion.
 for(const file of readdirSync(directory)){
  if(!['index','index.lock'].includes(file))throw Error('Unexpected temporary file.');
  unlinkSync(join(directory,file));
 }
 rmdirSync(directory);
}
