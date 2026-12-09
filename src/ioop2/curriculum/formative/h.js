import { formativeQuestion as q } from './model.js';

export const quizH = {
  id: 'h', title: 'Quiz H', week: 9, topic: 'Lambdas and generics',
  questions: [
    q('h-1', 'w9-05', 'single', 'Which of the following is a valid class declaration?',
      ['A. All of the answers are valid.', 'B. `class Test<T implements Runnable> {}`',
       'C. `class Test<T super Runnable> {}`', 'D. `class Test<T extends Runnable> {}`'],
      3, 'An upper bound restricts which type arguments are permitted. With `T extends Runnable`, code can use Runnable’s operations on a value of type T. For example, `task.run()` is available.',
      ['The `implements` and `super` declarations shown are invalid.',
       'A class declares its own interface with `implements`. A type parameter’s upper bound uses `extends`.',
       'A lower bound such as `? super Runnable` belongs to a wildcard use, not a type parameter declaration.',
       '`extends` marks an upper bound for either a class or an interface.']),
    q('h-2', 'w9-04', 'single', 'Which of the following is invalid?',
      ['A. `Collection<String> al = new ArrayList<String>();`', 'B. `List<String> al = new ArrayList<String>();`',
       'C. `ArrayList<Object> al = new ArrayList<String>();`', 'D. `ArrayList<String> al = new ArrayList<String>();`'],
      2, '`ArrayList<String>` implements `List<String>`, and `List<String>` extends `Collection<String>`. Generic types are invariant. Although every String is an Object, `ArrayList<String>` is not an `ArrayList<Object>`.',
      ['An ArrayList of String implements the collection contract for String elements.',
       'A List variable can refer to an ArrayList with the same element type.',
       'If this were allowed, callers could put any Object into a list that accepts only String values.',
       'The declared and created types match.']),
    q('h-3', 'w9-09', 'multi', 'Which of the following are correct forms of a lambda expression?',
      ['A. `parameter1 -> expression`', 'B. `parameter1 -> {statement; statement;}`',
       'C. `(parameter1, parameter2) -> statement; statement;`', 'D. `(parameter1, parameter2) -> expression`',
       'E. `parameter1, parameter2 -> expression`'],
      [0, 1, 3], 'You can omit parentheses for one implicitly typed parameter. Multiple parameters require parentheses. A body with multiple statements needs braces. A value-returning block needs an explicit return on its normal paths.',
      ['With one inferred parameter, the expression body can stand alone.',
       'A brace-delimited block can perform several statements, such as printing two lines.',
       'The statement sequence lacks the braces required to form a block body.',
       'The parentheses enclose both parameters and the expression gives the result.',
       'With two parameters, the parentheses are required.'],
      { examples: [{
        title: 'Three valid lambda forms',
        code: `java.util.function.IntUnaryOperator square = n -> n * n;
java.util.function.IntConsumer printTwice = n -> {
    System.out.println(n);
    System.out.println(n);
};
java.util.function.IntBinaryOperator add = (a, b) -> a + b;`,
      }] }),
    q('h-4', 'w9-09', 'single', 'What will happen when you click on startButton when it is set up with the following code? Assume the surrounding setup code is in place.',
      ['A. The code will not compile because it should not have multiple expressions in this form.',
       'B. The source of the event will be printed out with a blank line after it.',
       'C. The code will not compile because the parameter passed in the lambda expression does not have a type.',
       'D. The source of the event will be printed out with a blank line before it.'],
      3, 'When the button fires the action, Swing passes an event to the registered listener. The listener prints a blank line first and then the string representation of the event source.',
      ['The braces make a valid lambda block with two statements.',
       'The blank line is printed by the first statement, before the source.',
       'Java infers the parameter type from the required ActionListener method.',
       'The two println calls run in their written order. The source is normally the button that fired the event.'],
      { code: `startButton.addActionListener(e -> {
    System.out.println();
    System.out.println(e.getSource());
});`,
        clarification: 'This snippet uses corrected punctuation so the syntax matches the intended assessment question.',
        lines: [
          ['`startButton.addActionListener(e -> {`', 'Register the lambda rather than invoking it immediately. Its parameter e is inferred to be an ActionEvent.'],
          ['`System.out.println();`', 'Print a newline before any text from this callback.'],
          ['`System.out.println(e.getSource());`', 'Read the source object and print its string representation.'],
          ['`});`', 'Close the lambda block and the listener registration call.'],
        ],
      }),
  ],
};
