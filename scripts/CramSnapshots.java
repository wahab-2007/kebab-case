import com.sun.jdi.*;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.event.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;

public class CramSnapshots {
    private final String className;
    private final String sourceName;
    private final Map<Integer, Integer> displayedLines = new HashMap<>();
    private final Map<Long, String> references = new HashMap<>();
    private final ByteArrayOutputStream console = new ByteArrayOutputStream();
    private final Base64.Encoder encoder = Base64.getEncoder();
    private VirtualMachine vm;
    private int snapshots;

    private CramSnapshots(String[] args) {
        className = args[0];
        sourceName = args[1];
        for (String pair : args[2].split(",")) {
            String[] lines = pair.split(":");
            displayedLines.put(Integer.parseInt(lines[0]), Integer.parseInt(lines[1]));
        }
    }

    public static void main(String[] args) throws Exception {
        new CramSnapshots(args).run();
    }

    private void run() throws Exception {
        var launcher = Bootstrap.virtualMachineManager().defaultConnector();
        Map<String, Connector.Argument> settings = launcher.defaultArguments();
        settings.get("main").setValue(className);
        settings.get("options").setValue("-Djava.awt.headless=true -cp .");
        vm = launcher.launch(settings);
        Process child = vm.process();
        try {
            // The launch connector provides the suspended VMStart event. Resume each event set once.
            var prepare = vm.eventRequestManager().createClassPrepareRequest();
            prepare.addClassFilter(className + "*");
            prepare.enable();
            while (true) {
                EventSet events = vm.eventQueue().remove(6000);
                if (events == null) throw new IllegalStateException("Timed out waiting for Java execution");
                for (var event : events) {
                    if (event instanceof ClassPrepareEvent loaded) {
                        configureLines(loaded);
                    } else if (event instanceof BreakpointEvent entry) {
                        observe(entry);
                    } else if (event instanceof VMDeathEvent || event instanceof VMDisconnectEvent) {
                        events.resume();
                        finish(child);
                        return;
                    }
                }
                events.resume();
            }
        } finally {
            if (child.isAlive()) child.destroyForcibly();
        }
    }

    private void configureLines(ClassPrepareEvent loaded) {
        try {
            for (Location line : new LinkedHashSet<>(loaded.referenceType().allLineLocations())) {
                if (!displayedLines.containsKey(line.lineNumber()) || !sourceName.equals(line.sourceName())) continue;
                vm.eventRequestManager().createBreakpointRequest(line).enable();
            }
        } catch (AbsentInformationException ignored) {
            // Runtime-generated classes such as lambda adapters have no source line table.
        }
    }

    private void observe(LocatableEvent event) throws Exception {
        Location location = event.location();
        int line = displayedLines.get(location.lineNumber());
        if (++snapshots > 160) throw new IllegalStateException("Too many steps for an exercise trace");
        drainConsole(vm.process().getInputStream());
        var stack = event.thread().frames();
        var methodNames = new ArrayList<String>();
        for (var frame : stack.reversed()) {
            var method = frame.location().method();
            methodNames.add(method.isConstructor() ? method.declaringType().name().replaceFirst("^.*\\$", "") + "()" : method.name());
        }
        var locals = new ArrayList<String>();
        var frame = stack.getFirst();
        try {
            for (var local : frame.visibleVariables()) {
                if (local.isArgument() && local.name().equals("args") && frame.location().method().name().equals("main")) continue;
                locals.add(encode(local.name()));
                locals.add(encode(describe(frame.getValue(local))));
            }
        } catch (AbsentInformationException ignored) {
            // Synthetic methods may have no recorded local variable names.
        }
        System.out.print(line + "\t" + encode(console.toString(StandardCharsets.UTF_8)) + "\t"
            + encode(String.join("\n", methodNames)));
        for (String field : locals) System.out.print("\t" + field);
        System.out.println();
    }

    private String describe(Value value) {
        if (value instanceof StringReference text) return "\"" + text.value() + "\"";
        if (value instanceof ArrayReference array) {
            int limit = Math.min(array.length(), 16);
            var items = new ArrayList<String>();
            for (Value item : array.getValues(0, limit)) {
                items.add(item instanceof ArrayReference nested ? reference(nested) : describe(item));
            }
            if (array.length() > limit) items.add("…");
            return reference(array) + " [" + String.join(", ", items) + "]";
        }
        if (value instanceof ObjectReference object) {
            String type = object.referenceType().name();
            if (Set.of("java.lang.Integer", "java.lang.Double", "java.lang.Boolean", "java.lang.Character",
                    "java.lang.Long", "java.lang.Float", "java.lang.Short", "java.lang.Byte").contains(type)) {
                return describe(object.getValue(object.referenceType().fieldByName("value")));
            }
            if (type.equals("java.util.ArrayList")) {
                var elementData = object.referenceType().fieldByName("elementData");
                int size = ((IntegerValue) object.getValue(object.referenceType().fieldByName("size"))).value();
                var backing = (ArrayReference) object.getValue(elementData);
                var items = new ArrayList<String>();
                for (Value item : backing.getValues(0, Math.min(size, 16))) {
                    items.add(item instanceof ObjectReference nested && nested.referenceType().name().equals(type)
                        ? reference(nested) : describe(item));
                }
                if (size > 16) items.add("…");
                return reference(object) + " [" + String.join(", ", items) + "]";
            }
            return reference(object);
        }
        return String.valueOf(value);
    }

    private String reference(ObjectReference object) {
        return references.computeIfAbsent(object.uniqueID(), id -> {
            String type = object.referenceType().name().replaceFirst("^.*[.$]", "");
            return type + " #" + (references.size() + 1);
        });
    }

    private void drainConsole(InputStream stream) throws IOException {
        byte[] data = stream.readNBytes(stream.available());
        console.write(data);
    }

    private void finish(Process child) throws Exception {
        if (!child.waitFor(6, TimeUnit.SECONDS)) throw new IllegalStateException("Java did not exit");
        child.getInputStream().transferTo(console);
        if (child.exitValue() != 0) throw new IllegalStateException("Java exited with code " + child.exitValue());
        System.out.println("end\t" + encode(console.toString(StandardCharsets.UTF_8)));
    }

    private String encode(String value) {
        return encoder.encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }
}
