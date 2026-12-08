import { round } from './round.js';

const challenges=[
  ['Assignment in a guard','int count = 2;\nif (count = 1) {\n    count++;\n}',
    ['Change = to == in the condition.','Change int to double.','Remove the braces.'],0,
    'Using = produces an int value. The if condition needs a boolean; == compares the two integers.'],
  ['An off-by-one loop','int[] parts = {2,4,6};\nfor (int i=0; i<=parts.length; i++) {\n    System.out.println(parts[i]);\n}',
    ['Start at -1.','Change <= to <.','Increment i twice.'],1,
    'The final legal index is parts.length - 1. At index 3 the array access fails.'],
  ['An unassigned reference','String label = null;\nSystem.out.println(label.length());',
    ['Use the length field.','Call the method twice.','Assign a String before calling length().'],2,
    'Calling an instance method on null throws NullPointerException.'],
  ['Calling a method on a String','String item = "comet";\nSystem.out.println(item.length);',
    ['Use item.length().','Use item.size().','Replace the double quotes with single quotes.'],0,
    'String length() is a method. Only arrays expose a length field.'],
  ['A statically typed argument','var parts = new java.util.ArrayList<Integer>();\nparts.add("7");',
    ['Use add(7).','Use add(7.0).','Use add(true).'],0,
    'The argument must be an Integer. Java boxes the int 7, while a String or double has a different type.'],
  ['An instance field in static code','class Counter {\n    int value = 4;\n    static int read() {\n        return value;\n    }\n}',
    ['Declare value final.','Make read an instance method.','Remove the return keyword.'],1,
    'The field belongs to a Counter instance. A static method has no implicit this object.'],
  ['A loop that never reaches its bound','for (int i=4; i>0; i++) {\n    System.out.println(i);\n}',
    ['Use i-- to approach zero.','Change the body to print i twice.','Start i at 6.'],0,
    'The condition tests for a positive i, but the update moves away from zero. The intended countdown requires i--.'],
  ['An alias mistaken for a copy','var a = new java.awt.Point(1,2);\nvar b = a;\nb.x = 6;',
    ['The assignment already copies the object.','Use new java.awt.Point(a) if b should refer to a separate point.','Make b final to prevent a.x changing.'],1,
    'Assigning a to b copies its reference. A separate object is needed to isolate field updates.'],
];

export function mount(root,ctx,id) {
  const order=Array.from({length:challenges.length},(_,i)=>i);
  return round(root,ctx,id,(level,index)=>{
    const [title,code,options,answer,explanation]=challenges[order[index%order.length]];
    return {id:'debug-'+index,type:'bug',prompt:title+'. Which change addresses the fault?',code,options,answer,explanation};
  },{total:challenges.length});
}
