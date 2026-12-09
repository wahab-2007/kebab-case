export const quizB = {
  id: 'b',
  title: 'Quiz B',
  week: 3,
  topic: 'Inheritance',
  questions: [
    {
      id: 'formative-b-1',
      lessonId: 'w3-01',
      type: 'single',
      prompt: 'Which of the following is the correct way to make a class inherit from another in Java?',
      hint: 'Look for the Java keyword that names a single superclass.',
      options: [
        'A. `public class Car extends Vehicle`',
        'B. `public class Car inherits Vehicle`',
        'C. `public class Car extends Vehicle, Engine`',
        'D. `public class Car inherits Vehicle, Engine`',
      ],
      answer: 0,
      explanation: 'Write `extends` followed by the name of one superclass. The declaration says that `Car` is a subtype of `Vehicle`. The braces enclose the body of the new class.',
      feedback: [
        'Java uses `extends` to name a superclass.',
        '`inherits` is not a Java keyword.',
        'A class can extend only one class. It can implement several interfaces using `implements`.',
        '`inherits` is not a Java keyword, and a class cannot list two superclasses.',
      ],
      examples: [{ title: 'Car.java', code: 'public class Car extends Vehicle {\n}' }],
    },
    {
      id: 'formative-b-2',
      lessonId: 'w3-01',
      type: 'multi',
      prompt: 'Which of the following could be a correctly designed inheritance relationship in Java?',
      hint: 'Read each pair as “the first is a kind of the second”.',
      options: [
        'A. Kitchen inherits from room.',
        'B. Daffodil inherits from plant.',
        'C. Pen inherits from stationery.',
        'D. Orchid inherits from daffodil.',
        'E. Fish inherits from dolphin.',
        'F. Furniture inherits from table.',
      ],
      answer: [0, 1, 2],
      explanation: 'Inheritance describes an IS-A relationship. A kitchen is a kind of room, so code expecting a room could use a kitchen. Composition describes a HAS-A relationship. A kitchen can have an oven, so a `Kitchen` object can hold an `Oven` in a field. It would make little sense for `Kitchen` to extend `Oven`.',
      feedback: [
        'A kitchen is a type of room.',
        'A daffodil is a type of plant.',
        'A pen is an item of stationery.',
        'An orchid is a plant, but it is not a daffodil.',
        'A fish is not a dolphin. A dolphin is a mammal.',
        'A table is a piece of furniture. The proposed relationship goes in the opposite direction.',
      ],
    },
    {
      id: 'formative-b-3',
      lessonId: 'w3-11',
      type: 'multi',
      prompt: 'Which of the following are keywords that are related to inheritance in Java?',
      hint: 'Look for keywords used to refer to a superclass or control subclass access.',
      options: ['A. `super`', 'B. `protected`', 'C. `polymorphism`', 'D. `new`'],
      answer: [0, 1],
      explanation: '`super` lets a subclass call a superclass constructor or refer to an accessible superclass method or field. A `protected` member is accessible within its own package. Subclasses can also use it across packages under Java’s access rules. For an instance member accessed by a subclass in another package, the receiver must be of the accessing subclass’s type or one of its subtypes.',
      feedback: [
        '`super` refers to the superclass side of the current object. For example, `super(name)` invokes a superclass constructor.',
        '`protected` is an access modifier that permits access from subclasses subject to Java’s access rules.',
        'Polymorphism is a programming concept. An overridden instance method can behave differently depending on the actual object. Java has no `polymorphism` keyword.',
        '`new` creates an object whether or not the class extends a class you wrote. It is not specific to inheritance.',
      ],
      examples: [{
        title: 'Using super and protected',
        code: `class Vehicle {
    protected final String name;

    Vehicle(String name) {
        this.name = name;
    }

    protected void move() {
        System.out.println(name + " moves");
    }
}

class Car extends Vehicle {
    Car(String name) {
        super(name);
    }

    @Override
    protected void move() {
        super.move();
        System.out.println(name + " drives");
    }
}`,
      }],
    },
    {
      id: 'formative-b-4',
      lessonId: 'w3-04',
      type: 'multi',
      prompt: 'Consider the snippets of code below showing an attempt to override a method called move in Person. What would you need to delete or alter to get this code to run?',
      hint: 'Check both whether the subclass can see the superclass method and whether their parameter lists match.',
      snippets: [
        {
          title: 'Person.java',
          code: `public class Person {
    private void move() {
        System.out.println("walk");
    }
}`,
        },
        {
          title: 'Cyclist.java',
          code: `public class Cyclist extends Person {
    public void move(int speed) {
        super.move();
        System.out.println("cycle: " + speed);
    }
}`,
        },
      ],
      options: ['A. `private`', 'B. `extends Person`', 'C. `int speed`', 'D. `super.move();`'],
      answer: [0, 2],
      explanation: 'The formative key is A and C because the task asks for an override. Make `Person.move()` accessible and give the subclass method the same parameter list. Keep the inheritance declaration and the call to the superclass.',
      clarification: 'Changing `private` to `protected` alone lets the original code compile, but `move(int speed)` still declares an overload. When you remove `int speed`, also remove or replace its use in the print statement.',
      lines: [
        ['`public class Person {`', 'Declare the superclass.'],
        ['`private void move() {`', 'This method takes no arguments. Its access modifier rules out a call from this separate subclass.'],
        ['`System.out.println("walk");`', 'The superclass body prints walk.'],
        ['`public class Cyclist extends Person {`', 'Declare Cyclist as a subtype of Person.'],
        ['`public void move(int speed) {`', 'The extra parameter gives this method a different signature from move().'],
        ['`super.move();`', 'This tries to invoke Person.move() and currently fails the access check.'],
        ['`System.out.println("cycle: " + speed);`', 'This uses the parameter. Update the line when removing the parameter.'],
      ],
      feedback: [
        'A private method is not inherited and is inaccessible from this separate subclass. Make `Person.move()` protected or public so it can be overridden and called with `super`.',
        '`extends Person` makes `Cyclist` a subtype of `Person`. Keep it so there is a superclass method to override.',
        'The two method signatures must match for this override. `move(int)` takes one argument and `move()` takes none. Removing `int speed` also requires updating the print line that used it.',
        '`super.move();` calls the superclass implementation. The call is valid once `Person.move()` is accessible.',
      ],
      conceptsTitle: 'How the override works',
      concepts: [
        ['Method overriding', 'A subclass provides its own body for an inherited instance method. If `Person rider = new Cyclist();` then `rider.move()` runs the `Cyclist` body.'],
        ['Method overloading', 'Two methods share a name but accept different parameter lists. `move()` and `move(int)` are distinct overloads. The compiler uses the arguments at the call to choose a matching overload.'],
        ['Method signature', 'For these methods, compare the name, the number of parameters, and their types in order. Return types and parameter names do not make different overloads.'],
        ['Private and protected', '`private` keeps this method within `Person`. `protected` lets `Cyclist` access the inherited method and also permits access from other classes in the same package.'],
        ['The super keyword', '`super.move()` invokes the superclass implementation directly. Here it prints walk before the subclass prints cycle.'],
        ['The @Override annotation', '`@Override` asks the compiler to check whether the declaration really overrides a method. It catches mistakes such as leaving in the `int speed` parameter.'],
      ],
      examples: [
        {
          title: 'Person.java',
          code: `public class Person {
    protected void move() {
        System.out.println("walk");
    }
}`,
        },
        {
          title: 'Cyclist.java',
          code: `public class Cyclist extends Person {
    @Override
    public void move() {
        super.move();
        System.out.println("cycle");
    }
}`,
        },
      ],
      call: 'new Cyclist().move();',
      output: 'walk\ncycle',
    },
  ],
};
