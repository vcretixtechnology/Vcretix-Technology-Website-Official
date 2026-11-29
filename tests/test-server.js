import {testSite} from './cms-fixture.js';
await testSite({port:41879,password:process.env.VC_TEST_PASSWORD});
