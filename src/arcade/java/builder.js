import { round } from './round.js';

const programs=[
  ['Print a total',['int x = 3;','int y = 7;','int total = x + y;','System.out.println(total);'],
    [[1,0,2,3]],'Both variables must exist before computing total; their independent declarations can trade places.'],
  ['Construct an object',['class Beacon {','    private int strength;','    Beacon(int strength) {','        this.strength = strength;','    }','}'],
    [[0,2,3,4,1,5]],'A constructor belongs inside its class. The assignment stores the parameter in the object field.'],
  ['Create a subclass',['class Probe extends Device {','    Probe(int id) {','        super(id);','    } // constructor','} // class'],
    [],'The subclass constructor calls the Device constructor before doing any other work.'],
  ['Add Orion before Vega and inspect the first name',['var names = new java.util.ArrayList<String>();','names.add("Orion");','names.add("Vega");','System.out.println(names.get(0));'],
    [],'The question asks for Orion at index zero. add appends values in insertion order.'],
  ['Listen for a click',['var button = new javax.swing.JButton("Launch");','button.addActionListener(event -> {','    button.setText("Launched");','});'],
    [],'The listener is registered on an existing button. Its lambda body runs when an action event arrives.'],
  ['Start a task and wait',['Thread worker = new Thread(() -> System.out.println("work"));','worker.start();','worker.join();','System.out.println("done");'],
    [],'start schedules the worker. join waits for it to finish before the main thread prints done. This fragment belongs in a method that declares InterruptedException.'],
];

export function mount(root,ctx,id) {
  return round(root,ctx,id,(_level,index)=>{
    const [title,options,equivalent,explanation]=programs[index];
    return {id:'builder-'+index,type:'order',prompt:title+'. Arrange the Java lines in order.',options,
      equivalent,answer:options.map((_,i)=>i),explanation};
  },{timed:false,total:programs.length});
}
