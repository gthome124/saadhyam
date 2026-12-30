import { render } from 'preact';
import { App } from './app';
import { requestPersistence } from './db/db';
import './styles.css';

render(<App />, document.getElementById('app')!);
void requestPersistence();
