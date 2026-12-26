import Workspace from "../workspace";
import { ProfileCard } from "../auth-ui";
export default function Page(){return <Workspace active="/profile" label="Account" title="Your profile" intro="Manage your personal AdIntel workspace."><ProfileCard/></Workspace>;}
