import './global.css';
import styles from './a.module.css';

styles.a_1;
styles.primary;
styles['fade-in'];
styles['--a_2'];
styles.a_3;
styles.a_4;
styles.b_1;
styles.unknown; // Expected TS2339 error
