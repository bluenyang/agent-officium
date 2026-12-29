import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.omg.sysml.interactive.SysMLInteractive;

/** Check models with the reference implementation. Warnings also fail. */
public class PilotCheck {
  private static final Pattern LINE = Pattern.compile("line : (\\d+)");

  public static void main(String[] args) throws Exception {
    // Combine the files so that packages can refer to each other in any order.
    var source = new StringBuilder();
    var origins = new ArrayList<String>();
    for (int i = 1; i < args.length; i++) {
      List<String> lines = Files.readAllLines(Path.of(args[i]));
      for (int line = 1; line <= lines.size(); line++) {
        origins.add(args[i] + ":" + line);
      }
      source.append(String.join("\n", lines)).append("\n");
    }
    var checker = SysMLInteractive.createInstance();
    var output = System.out;
    System.setOut(new PrintStream(OutputStream.nullOutputStream()));
    checker.loadLibrary(args[0]);
    System.setOut(output);
    var result = checker.process(source.toString());
    var findings = new ArrayList<Object>();
    findings.addAll(result.getSyntaxErrors());
    findings.addAll(result.getSemanticErrors());
    findings.addAll(result.getWarnings());
    for (Object finding : findings) {
      Matcher line = LINE.matcher(finding.toString());
      int number = line.find() ? Integer.parseInt(line.group(1)) : 0;
      String origin = number > 0 && number <= origins.size() ? origins.get(number - 1) : "unknown";
      System.out.println(origin + " " + finding);
    }
    if (result.hasErrors() || !findings.isEmpty()) {
      System.exit(1);
    }
    System.out.println("Reference implementation accepted " + (args.length - 1) + " files.");
  }
}
