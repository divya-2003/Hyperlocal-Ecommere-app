import {expect,it} from "vitest";
import {parseCsvRecords,buildCsv} from "./csv";
import {parseInventoryCsv} from "./catalog-validation";
it("imports quoted commas, escaped quotes and multiline product names",()=>expect(parseCsvRecords('id,name\r\np1,"Pickle, \"\"Hot\"\"\nJar"')).toEqual([["id","name"],["p1",'Pickle, "Hot"\nJar']]));
it("rejects incomplete quoted CSV",()=>expect(()=>parseCsvRecords('id,name\np1,"Pickle')).toThrow());
it("does not turn missing or fractional stock into a count",()=>{expect(parseInventoryCsv('product_id,current_stock\np1,\np2,1.5').errors).toHaveLength(2);});
it("rejects duplicate inventory rows",()=>expect(parseInventoryCsv('product_id,current_stock\np1,2\np1,3').errors).toHaveLength(1));
it("exports CSV that round-trips product names",()=>{const csv=buildCsv([{id:"p1",name:'Pickle, "Hot"'}],[{key:"id",label:"id",get:r=>r.id},{key:"name",label:"name",get:r=>r.name}]);expect(parseCsvRecords(csv)[1]).toEqual(["p1",'Pickle, "Hot"']);});
