import Workspace from "../workspace"; import {Settings} from "../local_tools";
export default function Page(){return <Workspace active="/settings" label="Manage" title="Settings" intro="Adjust local browser preferences."><Settings /></Workspace>}
