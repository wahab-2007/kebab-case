import { fixture,step } from './model.js';

export const foundations=[
  fixture('postfix','w1-07','output','What is printed?',
    'int x = 5;\nint y = x++;\nSystem.out.println(x + " " + y);',
    [['5 5','The increment still runs. It leaves x at 6.'],['6 5','y receives the original value, and then the increment leaves x at 6.'],
     ['6 6','That would use the incremented value for y, as ++x would.'],['5 6','The increment changes x. It does not increment y.']],1,
    'Java takes the original value of x for the assignment to y. The increment leaves x at 6 before println reads either variable.',
    'A postfix increment yields the old value; a prefix increment yields the new value.',[
      step(1,'Create x and store 5.',{x:'5'},{stack:['main']}),
      step(2,'Read the old value 5 for the expression x++, then store 6 back in x.',{x:'6'},{stack:['main']}),
      step(2,'Assign the expression’s old value to y.',{x:'6',y:'5'},{stack:['main']}),
      step(3,'Read x and y in that order and print them separated by one space.',{x:'6',y:'5'},{print:'6 5\n',stack:['main']}),
    ],{type:'output',text:'6 5\n'}),
  fixture('short-circuit','w1-06','output','What happens with this null reference?',
    'String name = null;\nboolean ready = name != null && name.length() > 0;\nSystem.out.println(ready);',
    [['false','The false left side decides && before the length call.'],['true','The null check is false.'],
     ['NullPointerException','The right side is not evaluated, so name is never dereferenced.'],['Compilation error','The two comparisons produce booleans and are valid operands for &&.']],0,
    'The left test is false. Java skips evaluating the right side, stores false in ready and prints it.',
    '&& stops on false. || stops on true.',[
      step(1,'Give name the null reference. It points to no String object.',{name:'null'}),
      step(2,'name != null is false, so skip name.length() and store false.',{name:'null',ready:'false'}),
      step(3,'Print the stored boolean.',{name:'null',ready:'false'},{print:'false\n'}),
    ],{type:'output',text:'false\n'}),
];
