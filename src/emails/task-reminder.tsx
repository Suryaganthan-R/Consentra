import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "react-email";

export default function TaskReminderEmail(props: {
  name: string;
  organizationName: string;
  organizationSlug: string;
  appUrl: string;
  tasks: { id: string; title: string; dueDate: string; overdue: boolean }[];
}) {
  const base = `${props.appUrl}/o/${props.organizationSlug}`;
  return (
    <Html lang="en">
      <Head />
      <Preview>Tasks due in {props.organizationName}</Preview>
      <Body style={{ backgroundColor: "#fafaf7", fontFamily: "Arial, sans-serif" }}>
        <Container style={{ padding: "32px", color: "#0a0b0f" }}>
          <Heading as="h1" style={{ fontSize: "20px" }}>
            Tasks due in {props.organizationName}
          </Heading>
          <Text>Hi {props.name}, these tasks are assigned to you.</Text>
          {props.tasks.map((task) => (
            <Text key={task.id}>
              <a href={`${base}/tasks/${task.id}`} style={{ color: "#4f46e5" }}>
                {task.title}
              </a>
              <br />
              {task.overdue ? "Overdue since" : "Due"} {task.dueDate}
            </Text>
          ))}
          <Button
            href={`${base}/tasks`}
            style={{
              backgroundColor: "#4f46e5",
              color: "#ffffff",
              padding: "12px 20px",
              borderRadius: "8px",
            }}
          >
            Open tasks
          </Button>
          <Text style={{ color: "#5b5d66", fontSize: "12px" }}>
            You can turn these reminders off in the organization settings.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
